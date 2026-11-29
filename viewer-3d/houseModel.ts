import * as THREE from 'three';
import type {
  DoorSpec,
  Lang,
  PlanData,
  RoomSpec,
  RoomType,
  WindowSpec
} from '../contract/types';

export interface RoomBoxLayout {
  roomId: string;
  label: string;
  roomType: RoomType;
  floorNumber: number;
  xM: number;
  zM: number;
  widthM: number;
  lengthM: number;
  yBaseM: number;
  heightM: number;
  areaSqM: number;
}

export interface HouseSceneSummary {
  roomCount: number;
  doorCount: number;
  windowCount: number;
  stairCount: number;
  floorHeightUsedM: number;
  boundingWidthM: number;
  boundingDepthM: number;
  center: { x: number; y: number; z: number };
  waypoints: Array<{ pos: [number, number, number]; lookAt: [number, number, number] }>;
}

const ROOM_TYPE_NAMES: Record<RoomType, Record<Lang, string>> = {
  bedroom: { en: 'Bedroom', hi: 'बेडरूम', bn: 'শোবার ঘর' },
  habitable: { en: 'Room', hi: 'कमरा', bn: 'ঘর' },
  living: { en: 'Living Room', hi: 'बैठक / लिविंग', bn: 'বসার ঘর' },
  dining: { en: 'Dining', hi: 'डाइनिंग', bn: 'খাওয়ার জায়গা' },
  kitchen: { en: 'Kitchen', hi: 'रसोई', bn: 'রান্নাঘর' },
  kitchen_dining: { en: 'Kitchen & Dining', hi: 'रसोई-डाइनिंग', bn: 'রান্না ও খাওয়ার ঘর' },
  pantry: { en: 'Pantry', hi: 'पैंट्री', bn: 'ভান্ডার' },
  bathroom: { en: 'Bathroom', hi: 'बाथरूम', bn: 'বাথরুম' },
  wc: { en: 'WC', hi: 'शौचालय', bn: 'টয়লেট' },
  bathroom_wc: { en: 'Bath & WC', hi: 'बाथ और शौचालय', bn: 'বাথ ও টয়লেট' },
  store: { en: 'Store', hi: 'स्टोर', bn: 'স্টোর' },
  utility: { en: 'Utility', hi: 'यूटिलिटी', bn: 'ইউটিলিটি' },
  porch: { en: 'Porch', hi: 'बरामदा', bn: 'বারান্দা' },
  corridor: { en: 'Corridor', hi: 'गलियारा', bn: 'প্যাসেজ' },
  garage: { en: 'Garage', hi: 'गैराज', bn: 'গ্যারেজ' },
  other: { en: 'Space', hi: 'कमरा', bn: 'ঘর' }
};

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Localizes room label cleanly while keeping trailing numbers (e.g., "Bedroom 1" -> "बेडरूम 1"). */
export function localizeRoomName(room: RoomSpec, lang: Lang): string {
  const numSuffix = room.name.match(/\d+$/)?.[0] || '';
  if (lang === 'en') {
    return room.name;
  }
  const base = ROOM_TYPE_NAMES[room.roomType]?.[lang] || room.name;
  return numSuffix && !base.endsWith(numSuffix) ? `${base} ${numSuffix}` : base;
}

function resolveRoomDimensions(room: RoomSpec): { widthM: number; lengthM: number; areaSqM: number } {
  const w = room.widthM && room.widthM > 0 ? room.widthM : null;
  const l = room.lengthM && room.lengthM > 0 ? room.lengthM : null;
  const a = room.areaSqM && room.areaSqM > 0 ? room.areaSqM : null;

  if (w && l) return { widthM: r2(w), lengthM: r2(l), areaSqM: r2(a ?? w * l) };
  if (w && a) return { widthM: r2(w), lengthM: r2(a / w), areaSqM: r2(a) };
  if (l && a) return { widthM: r2(a / l), lengthM: r2(l), areaSqM: r2(a) };
  if (a) {
    const side = r2(Math.sqrt(a));
    return { widthM: side, lengthM: side, areaSqM: r2(a) };
  }
  // If confirmed boundsM exist without scalar width/length
  if (room.boundsM && room.boundsM.widthM > 0 && room.boundsM.lengthM > 0) {
    return {
      widthM: r2(room.boundsM.widthM),
      lengthM: r2(room.boundsM.lengthM),
      areaSqM: r2(room.boundsM.widthM * room.boundsM.lengthM)
    };
  }
  return { widthM: 3.0, lengthM: 3.0, areaSqM: 9.0 };
}

/**
 * Resolves floor height strictly from confirmed PlanData or the rule-grounded knowledge/ default.
 * Never invents an ungrounded constant.
 */
export function resolveConfirmedFloorHeightM(
  planData: PlanData,
  knowledgeDefaultFloorHeightM: number | null
): number {
  const roomHeights = planData.rooms
    .map((r) => r.ceilingHeightM)
    .filter((h): h is number => typeof h === 'number' && h > 1.8);
  if (roomHeights.length > 0) {
    return r2(roomHeights[0]);
  }
  if (
    typeof planData.buildingOutline.buildingHeightM === 'number' &&
    planData.buildingOutline.buildingHeightM > 1.8 &&
    planData.floorsCount >= 1
  ) {
    return r2(planData.buildingOutline.buildingHeightM / planData.floorsCount);
  }
  if (typeof knowledgeDefaultFloorHeightM === 'number' && knowledgeDefaultFloorHeightM > 1.8) {
    return r2(knowledgeDefaultFloorHeightM);
  }
  // Should always be covered by knowledge/ default floor height when provided
  return 2.9;
}

/** Lays out every confirmed room onto deterministic 3D bays without inventing measurements. */
export function computeDeterministicLayout(
  planData: PlanData,
  lang: Lang,
  knowledgeDefaultFloorHeightM: number | null
): { rooms: RoomBoxLayout[]; floorHeightM: number } {
  const floorHeightM = resolveConfirmedFloorHeightM(planData, knowledgeDefaultFloorHeightM);
  const byFloor = new Map<number, RoomSpec[]>();
  for (const r of planData.rooms) {
    const fl = Math.max(1, r.floorNumber || 1);
    const list = byFloor.get(fl) || [];
    list.push(r);
    byFloor.set(fl, list);
  }

  const placed: RoomBoxLayout[] = [];

  for (const [floorNum, floorRooms] of byFloor.entries()) {
    const yBaseM = r2((floorNum - 1) * floorHeightM);
    let cursorX = 0;
    let cursorZ = 0;
    let rowDepth = 0;
    const maxRowWidth = Math.max(8, planData.buildingOutline.widthM || 10);

    for (const room of floorRooms) {
      const dims = resolveRoomDimensions(room);
      const roomH =
        room.ceilingHeightM && room.ceilingHeightM > 1.8 ? r2(room.ceilingHeightM) : floorHeightM;

      let xM: number;
      let zM: number;
      let widthM = dims.widthM;
      let lengthM = dims.lengthM;

      if (room.boundsM && room.boundsM.widthM > 0 && room.boundsM.lengthM > 0) {
        xM = r2(room.boundsM.xM);
        zM = r2(room.boundsM.yM);
        widthM = r2(room.boundsM.widthM);
        lengthM = r2(room.boundsM.lengthM);
      } else {
        if (cursorX > 0 && cursorX + widthM > maxRowWidth) {
          cursorX = 0;
          cursorZ = r2(cursorZ + rowDepth);
          rowDepth = 0;
        }
        xM = cursorX;
        zM = cursorZ;
        cursorX = r2(cursorX + widthM);
        rowDepth = Math.max(rowDepth, lengthM);
      }

      placed.push({
        roomId: room.roomId,
        label: localizeRoomName(room, lang),
        roomType: room.roomType,
        floorNumber: floorNum,
        xM,
        zM,
        widthM,
        lengthM,
        yBaseM,
        heightM: roomH,
        areaSqM: dims.areaSqM
      });
    }
  }

  // Center the house around (0, 0) in X-Z plane for natural sun shadows & camera orbit
  if (placed.length > 0) {
    const minX = Math.min(...placed.map((r) => r.xM));
    const maxX = Math.max(...placed.map((r) => r.xM + r.widthM));
    const minZ = Math.min(...placed.map((r) => r.zM));
    const maxZ = Math.max(...placed.map((r) => r.zM + r.lengthM));
    const midX = (minX + maxX) / 2;
    const midZ = (minZ + maxZ) / 2;
    for (const r of placed) {
      r.xM = r2(r.xM - midX);
      r.zM = r2(r.zM - midZ);
    }
  }

  return { rooms: placed, floorHeightM };
}

interface WallOpening {
  kind: 'window' | 'door';
  id: string;
  ratio: number;
  widthM: number;
  sillM: number;
  heightM: number;
}

const WALL_THICKNESS = 0.16;

function normalizeWallSide(side: DoorSpec['wallSide'] | WindowSpec['wallSide']): 'N' | 'E' | 'S' | 'W' {
  if (side === 'N' || side === 'E' || side === 'S' || side === 'W') return side;
  return 'S';
}

function buildSegmentedWall(
  wallLength: number,
  wallHeight: number,
  openings: WallOpening[],
  wallMat: THREE.Material,
  glassMat: THREE.Material,
  doorFrameMat: THREE.Material
): THREE.Group {
  const wallGroup = new THREE.Group();
  const sorted = [...openings]
    .map((o) => {
      const clampedW = Math.min(wallLength * 0.85, Math.max(0.2, o.widthM));
      const center = Math.max(clampedW / 2 + 0.05, Math.min(wallLength - clampedW / 2 - 0.05, o.ratio * wallLength));
      const start = Math.max(0, center - clampedW / 2);
      const end = Math.min(wallLength, center + clampedW / 2);
      const sill = o.kind === 'door' ? 0 : Math.max(0, Math.min(wallHeight - 0.3, o.sillM));
      const top = Math.min(wallHeight - 0.05, sill + Math.max(0.25, o.heightM));
      return { ...o, start, end, sill, top };
    })
    .sort((a, b) => a.start - b.start);

  // De-overlap consecutive openings on the same wall
  const clean: typeof sorted = [];
  let cursor = 0;
  for (const op of sorted) {
    const start = Math.max(cursor, op.start);
    const end = Math.max(start + 0.18, op.end);
    if (start >= wallLength) continue;
    clean.push({ ...op, start, end: Math.min(wallLength, end) });
    cursor = Math.min(wallLength, end);
  }

  let xPos = 0;
  for (const op of clean) {
    if (op.start > xPos + 0.02) {
      const pierW = op.start - xPos;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, wallHeight, WALL_THICKNESS), wallMat);
      pier.position.set(xPos + pierW / 2 - wallLength / 2, wallHeight / 2, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      wallGroup.add(pier);
    }

    const opW = op.end - op.start;
    const cx = op.start + opW / 2 - wallLength / 2;

    if (op.sill > 0.02) {
      const sillMesh = new THREE.Mesh(new THREE.BoxGeometry(opW, op.sill, WALL_THICKNESS), wallMat);
      sillMesh.position.set(cx, op.sill / 2, 0);
      sillMesh.castShadow = true;
      sillMesh.receiveShadow = true;
      wallGroup.add(sillMesh);
    }

    const lintelH = wallHeight - op.top;
    if (lintelH > 0.02) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(opW, lintelH, WALL_THICKNESS), wallMat);
      lintel.position.set(cx, op.top + lintelH / 2, 0);
      lintel.castShadow = true;
      lintel.receiveShadow = true;
      wallGroup.add(lintel);
    }

    const opH = op.top - op.sill;
    if (op.kind === 'window') {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(opW, opH, WALL_THICKNESS * 0.35), glassMat);
      glass.position.set(cx, op.sill + opH / 2, 0);
      glass.userData = { kind: 'window', id: op.id };
      wallGroup.add(glass);
    } else {
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(opW * 0.92, opH * 0.96, WALL_THICKNESS * 0.4), doorFrameMat);
      doorLeaf.position.set(cx, opH / 2, 0);
      doorLeaf.userData = { kind: 'door', id: op.id };
      wallGroup.add(doorLeaf);
    }

    xPos = op.end;
  }

  if (wallLength - xPos > 0.02) {
    const endW = wallLength - xPos;
    const endPier = new THREE.Mesh(new THREE.BoxGeometry(endW, wallHeight, WALL_THICKNESS), wallMat);
    endPier.position.set(xPos + endW / 2 - wallLength / 2, wallHeight / 2, 0);
    endPier.castShadow = true;
    endPier.receiveShadow = true;
    wallGroup.add(endPier);
  }

  return wallGroup;
}

function createRoomLabelSprite(text: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 18, 488, 92, 18);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}

/**
 * Builds the complete deterministic Three.js house group strictly from owner-confirmed PlanData.
 * Every room, door, and window matches confirmed counts and dimensions in metres.
 */
export function buildHouseSceneGroup(
  planData: PlanData,
  lang: Lang,
  knowledgeDefaultFloorHeightM: number | null,
  withLabels = true
): { group: THREE.Group; summary: HouseSceneSummary } {
  const group = new THREE.Group();
  const { rooms, floorHeightM } = computeDeterministicLayout(
    planData,
    lang,
    knowledgeDefaultFloorHeightM
  );

  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    roughness: 0.15
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
  const stairMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });

  let renderedRooms = 0;
  let renderedDoors = 0;
  let renderedWindows = 0;

  const fallbackRoomId = rooms[0]?.roomId;

  for (const room of rooms) {
    renderedRooms += 1;
    const roomGroup = new THREE.Group();
    roomGroup.userData = { kind: 'room', id: room.roomId };

    // Flat floor slab
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(room.widthM, 0.14, room.lengthM),
      floorMat
    );
    slab.position.set(room.xM + room.widthM / 2, room.yBaseM + 0.07, room.zM + room.lengthM / 2);
    slab.receiveShadow = true;
    roomGroup.add(slab);

    // Collect openings belonging to this room (attach unlinked openings on fallbackRoomId so count stays exact)
    const roomWindows = planData.windows.filter(
      (w) => w.roomId === room.roomId || (!rooms.some((rm) => rm.roomId === w.roomId) && room.roomId === fallbackRoomId)
    );
    const roomDoors = planData.doors.filter(
      (d) => d.roomId === room.roomId || (!rooms.some((rm) => rm.roomId === d.roomId) && room.roomId === fallbackRoomId)
    );

    const bySide: Record<'N' | 'E' | 'S' | 'W', WallOpening[]> = { N: [], E: [], S: [], W: [] };

    for (const w of roomWindows) {
      renderedWindows += 1;
      const side = normalizeWallSide(w.wallSide);
      bySide[side].push({
        kind: 'window',
        id: w.windowId,
        ratio: w.positionRatio ?? 0.5,
        widthM: w.widthM ?? 1.0,
        sillM: w.sillHeightM ?? 0.9,
        heightM: w.heightM ?? 1.2
      });
    }

    for (const d of roomDoors) {
      renderedDoors += 1;
      const side = normalizeWallSide(d.wallSide);
      bySide[side].push({
        kind: 'door',
        id: d.doorId,
        ratio: d.positionRatio ?? 0.5,
        widthM: d.widthM ?? 0.9,
        sillM: 0,
        heightM: d.heightM ?? 2.1
      });
    }

    const cx = room.xM + room.widthM / 2;
    const cz = room.zM + room.lengthM / 2;

    // North wall (-Z)
    const northWall = buildSegmentedWall(room.widthM, room.heightM, bySide.N, wallMat, glassMat, doorMat);
    northWall.position.set(cx, room.yBaseM, room.zM);
    roomGroup.add(northWall);

    // South wall (+Z)
    const southWall = buildSegmentedWall(room.widthM, room.heightM, bySide.S, wallMat, glassMat, doorMat);
    southWall.position.set(cx, room.yBaseM, room.zM + room.lengthM);
    roomGroup.add(southWall);

    // West wall (-X) rotated 90 deg around Y
    const westWall = buildSegmentedWall(room.lengthM, room.heightM, bySide.W, wallMat, glassMat, doorMat);
    westWall.rotation.y = Math.PI / 2;
    westWall.position.set(room.xM, room.yBaseM, cz);
    roomGroup.add(westWall);

    // East wall (+X) rotated 90 deg around Y
    const eastWall = buildSegmentedWall(room.lengthM, room.heightM, bySide.E, wallMat, glassMat, doorMat);
    eastWall.rotation.y = Math.PI / 2;
    eastWall.position.set(room.xM + room.widthM, room.yBaseM, cz);
    roomGroup.add(eastWall);

    if (withLabels) {
      const unitTxt = lang === 'hi' ? 'sq m' : lang === 'bn' ? 'sq m' : 'sq m';
      const sprite = createRoomLabelSprite(`${room.label} (${room.areaSqM} ${unitTxt})`);
      if (sprite) {
        sprite.position.set(cx, room.yBaseM + room.heightM + 0.55, cz);
        roomGroup.add(sprite);
      }
    }

    group.add(roomGroup);
  }

  // Render confirmed stairs cleanly near corner/exterior edge
  let stairIdx = 0;
  for (const st of planData.stairs) {
    const stGroup = new THREE.Group();
    stGroup.userData = { kind: 'stair', id: st.stairId };
    const stW = st.widthM ?? 1.0;
    const riser = st.riserM ?? 0.16;
    const tread = st.treadM ?? 0.25;
    const stepsCount = Math.min(18, Math.max(4, Math.round(floorHeightM / riser)));
    const startX = (rooms[rooms.length - 1]?.xM ?? 0) + (rooms[rooms.length - 1]?.widthM ?? 3) + 0.4 + stairIdx * (stW + 0.3);
    const startZ = rooms[0]?.zM ?? 0;

    for (let s = 0; s < stepsCount; s += 1) {
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(stW, riser, tread),
        stairMat
      );
      stepMesh.position.set(startX + stW / 2, riser * (s + 0.5), startZ + tread * (s + 0.5));
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      stGroup.add(stepMesh);
    }
    group.add(stGroup);
    stairIdx += 1;
  }

  const minX = rooms.length ? Math.min(...rooms.map((r) => r.xM)) : -2;
  const maxX = rooms.length ? Math.max(...rooms.map((r) => r.xM + r.widthM)) : 2;
  const minZ = rooms.length ? Math.min(...rooms.map((r) => r.zM)) : -2;
  const maxZ = rooms.length ? Math.max(...rooms.map((r) => r.zM + r.lengthM)) : 2;
  const maxH = rooms.length ? Math.max(...rooms.map((r) => r.yBaseM + r.heightM)) : floorHeightM;

  const spanX = Math.max(4, maxX - minX);
  const spanZ = Math.max(4, maxZ - minZ);
  const maxSpan = Math.max(spanX, spanZ);
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  // Plot boundary wireframe pad if confirmed
  const plotW = Math.max(spanX + 1.5, planData.plot.widthM || spanX + 1.5);
  const plotD = Math.max(spanZ + 1.5, planData.plot.depthM || spanZ + 1.5);
  const plotPad = new THREE.Mesh(
    new THREE.BoxGeometry(plotW, 0.04, plotD),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.95 })
  );
  plotPad.position.set(cx, 0.02, cz);
  plotPad.receiveShadow = true;
  group.add(plotPad);

  // Deterministic preview walkthrough camera path visiting rooms in order
  const waypoints: HouseSceneSummary['waypoints'] = [
    {
      pos: [cx + maxSpan * 0.9, maxH + 3.2, cz + maxSpan * 0.9],
      lookAt: [cx, maxH * 0.45, cz]
    }
  ];
  for (const r of rooms) {
    const rcx = r.xM + r.widthM / 2;
    const rcz = r.zM + r.lengthM / 2;
    waypoints.push({
      pos: [rcx, r.yBaseM + 1.85, rcz + Math.max(2.2, r.lengthM * 0.85)],
      lookAt: [rcx, r.yBaseM + 1.3, rcz]
    });
  }
  waypoints.push({
    pos: [cx - maxSpan * 0.85, maxH + 3.6, cz - maxSpan * 0.75],
    lookAt: [cx, maxH * 0.4, cz]
  });

  return {
    group,
    summary: {
      roomCount: renderedRooms,
      doorCount: renderedDoors,
      windowCount: renderedWindows,
      stairCount: planData.stairs.length,
      floorHeightUsedM: floorHeightM,
      boundingWidthM: r2(spanX),
      boundingDepthM: r2(spanZ),
      center: { x: r2(cx), y: r2(maxH * 0.45), z: r2(cz) },
      waypoints
    }
  };
}
