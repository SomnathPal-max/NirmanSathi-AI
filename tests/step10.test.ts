import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Lang, PlanData } from '../contract/types';
import { containsBannedWord } from '../contract/validators';
import { COPY } from '../app/i18n';
import { loadKnowledgeSetFromDisk } from '../rule-engine/knowledgeDisk';
import { buildHouseSceneGroup, localizeRoomName } from '../viewer-3d/houseModel';
import { supportsCanvasRecording } from '../viewer-3d/previewScene';
import { computeSceneSunState } from '../viewer-3d/sunLighting';

function collectKindCount(root: THREE.Object3D, kind: string): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj.userData?.kind === kind) count += 1;
  });
  return count;
}

function makeConfirmedSample(): PlanData {
  return {
    floorsCount: 1,
    areaContext: 'Kolkata',
    northDirectionDeg: 0,
    northConfidence: 'high',
    plot: { widthM: 10, depthM: 10, areaSqM: 100, confidence: 'high' },
    buildingOutline: {
      widthM: 8,
      depthM: 7,
      footprintSqM: 56,
      buildingHeightM: null,
      setbacksM: { frontM: 1.2, rearM: 1.8, leftSideM: 1.0, rightSideM: 1.0 },
      confidence: 'high'
    },
    rooms: [
      {
        roomId: 'r_bed1',
        name: 'Bedroom 1',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: 3.0,
        lengthM: 4.0,
        areaSqM: 12.0,
        ceilingHeightM: null,
        confidence: 'high'
      },
      {
        roomId: 'r_kit1',
        name: 'Kitchen 1',
        roomType: 'kitchen',
        floorNumber: 1,
        widthM: 2.5,
        lengthM: 3.0,
        areaSqM: 7.5,
        ceilingHeightM: null,
        confidence: 'high'
      }
    ],
    doors: [
      {
        doorId: 'd1',
        roomId: 'r_bed1',
        wallSide: 'S',
        widthM: 0.9,
        heightM: 2.1,
        positionRatio: 0.5,
        confidence: 'high'
      },
      {
        doorId: 'd2',
        roomId: 'r_kit1',
        wallSide: 'S',
        widthM: 0.85,
        heightM: 2.1,
        positionRatio: 0.5,
        confidence: 'high'
      }
    ],
    windows: [
      {
        windowId: 'w1',
        roomId: 'r_bed1',
        wallSide: 'W',
        opensTo: 'exterior',
        widthM: 0.8,
        heightM: 1.0,
        sillHeightM: 0.9,
        areaSqM: 0.8,
        positionRatio: 0.5,
        confidence: 'high'
      },
      {
        windowId: 'w2',
        roomId: 'r_kit1',
        wallSide: 'E',
        opensTo: 'exterior',
        widthM: 1.0,
        heightM: 1.0,
        sillHeightM: 0.9,
        areaSqM: 1.0,
        positionRatio: 0.5,
        confidence: 'high'
      }
    ],
    stairs: [],
    unknownItems: []
  };
}

describe('Step 10: Deterministic 3D model, sun slider & preview walkthrough', () => {
  it('builds exact room, door, and window counts from confirmed PlanData and uses knowledge/ floor height', () => {
    const knowledge = loadKnowledgeSetFromDisk('Kolkata', './knowledge');
    const beforeData = makeConfirmedSample();

    const { group: gBefore, summary: sBefore } = buildHouseSceneGroup(
      beforeData,
      'en',
      knowledge.defaultFloorHeightM,
      false
    );

    expect(sBefore.roomCount).toBe(2);
    expect(sBefore.doorCount).toBe(2);
    expect(sBefore.windowCount).toBe(2);
    expect(sBefore.floorHeightUsedM).toBe(2.9);

    expect(collectKindCount(gBefore, 'room')).toBe(beforeData.rooms.length);
    expect(collectKindCount(gBefore, 'door')).toBe(beforeData.doors.length);
    expect(collectKindCount(gBefore, 'window')).toBe(beforeData.windows.length);

    // After applying window fix (0.8 m -> 1.2 m), verify 3D glass mesh width literally increases
    const afterData: PlanData = JSON.parse(JSON.stringify(beforeData));
    afterData.windows[0].widthM = 1.2;
    const { group: gAfter } = buildHouseSceneGroup(
      afterData,
      'en',
      knowledge.defaultFloorHeightM,
      false
    );

    let beforeWinW = 0;
    let afterWinW = 0;
    gBefore.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData?.kind === 'window' && o.userData?.id === 'w1') {
        const params = (o.geometry as THREE.BoxGeometry).parameters;
        beforeWinW = params.width;
      }
    });
    gAfter.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData?.kind === 'window' && o.userData?.id === 'w1') {
        const params = (o.geometry as THREE.BoxGeometry).parameters;
        afterWinW = params.width;
      }
    });
    expect(beforeWinW).toBeCloseTo(0.8, 2);
    expect(afterWinW).toBeCloseTo(1.2, 2);
  });

  it('localizes room labels into EN, HI, and BN and computes SunCalc trajectory east -> noon -> west', () => {
    const sample = makeConfirmedSample();
    expect(localizeRoomName(sample.rooms[0], 'en')).toBe('Bedroom 1');
    expect(localizeRoomName(sample.rooms[0], 'hi')).toBe('बेडरूम 1');
    expect(localizeRoomName(sample.rooms[0], 'bn')).toBe('শোবার ঘর 1');

    const morning = computeSceneSunState({
      minuteOfDay: 420,
      lat: 22.5726,
      lng: 88.3639,
      northDirectionDeg: 0,
      dateIso: '2026-06-21'
    });
    const afternoon = computeSceneSunState({
      minuteOfDay: 990,
      lat: 22.5726,
      lng: 88.3639,
      northDirectionDeg: 0,
      dateIso: '2026-06-21'
    });
    expect(morning.azimuthDeg).toBeLessThan(150); // Morning East
    expect(afternoon.azimuthDeg).toBeGreaterThan(220); // Afternoon West
    expect(morning.position[0]).toBeGreaterThan(0); // +X East
    expect(afternoon.position[0]).toBeLessThan(0); // -X West
  });

  it('guards unsupported canvas recording browsers cleanly and avoids all banned words across EN/HI/BN', () => {
    expect(supportsCanvasRecording(null)).toBe(false);
    expect(supportsCanvasRecording({} as HTMLCanvasElement)).toBe(false);

    for (const lang of ['en', 'hi', 'bn'] as Lang[]) {
      for (const [k, v] of Object.entries(COPY[lang])) {
        const txt = Array.isArray(v) ? v.join(' ') : String(v);
        expect(containsBannedWord(txt), `Banned word in COPY.${lang}.${k}`).toBeNull();
      }
    }
  });
});
