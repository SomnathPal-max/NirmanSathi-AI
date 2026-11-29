import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Firestore
} from 'firebase/firestore';
import type {
  DoorSpec,
  PlanData,
  PlanVersion,
  RoomSpec,
  StairSpec,
  WindowSpec
} from '../../contract/types';
import { validatePlanData } from '../../contract/validators';

export interface AttentionItem {
  id: string;
  kind: 'north' | 'unknown' | 'room' | 'window' | 'door' | 'stair' | 'plot';
  label: string;
  detail: string;
}

/** Collects unknown or low-confidence items to ask the owner about first before confirming. */
export function collectNeedsAttentionItems(plan: PlanData): AttentionItem[] {
  const items: AttentionItem[] = [];

  if (plan.northDirectionDeg === null || plan.northConfidence === 'low') {
    items.push({
      id: 'att-north',
      kind: 'north',
      label: 'North direction',
      detail:
        plan.northDirectionDeg === null
          ? 'Not clearly marked on the plan. Choose which way north points or use your compass.'
          : `Low confidence (${plan.northDirectionDeg} deg). Verify north arrow.`
    });
  }

  plan.unknownItems.forEach((txt, idx) => {
    items.push({
      id: `att-unknown-${idx}`,
      kind: 'unknown',
      label: 'Unread item from drawing',
      detail: txt
    });
  });

  if (
    plan.plot.confidence === 'low' ||
    plan.plot.widthM === null ||
    plan.plot.depthM === null
  ) {
    items.push({
      id: 'att-plot',
      kind: 'plot',
      label: 'Plot boundary & setbacks',
      detail: 'Plot width, depth, or setbacks are incomplete or marked low confidence (enter in m).'
    });
  }

  for (const r of plan.rooms) {
    if (r.confidence === 'low' || r.widthM === null || r.lengthM === null || r.areaSqM === null) {
      items.push({
        id: `att-room-${r.roomId}`,
        kind: 'room',
        label: r.name,
        detail: `Confidence: ${r.confidence}. Check width (m) and length (m).`
      });
    }
  }

  for (const w of plan.windows) {
    if (
      w.confidence === 'low' ||
      w.wallSide === 'unknown' ||
      w.opensTo === 'unknown' ||
      w.widthM === null
    ) {
      items.push({
        id: `att-win-${w.windowId}`,
        kind: 'window',
        label: `Window ${w.windowId}`,
        detail: `Check wall side (${w.wallSide}), opening (${w.opensTo}), and size (m).`
      });
    }
  }

  for (const d of plan.doors) {
    if (d.confidence === 'low' || d.widthM === null) {
      items.push({
        id: `att-door-${d.doorId}`,
        kind: 'door',
        label: `Door ${d.doorId}`,
        detail: `Check door width (m) and wall side (${d.wallSide}).`
      });
    }
  }

  for (const s of plan.stairs) {
    if (s.confidence === 'low' || s.widthM === null || s.riserM === null || s.treadM === null) {
      items.push({
        id: `att-stair-${s.stairId}`,
        kind: 'stair',
        label: `Stair ${s.stairId}`,
        detail: 'Check stair width, riser, and tread (m).'
      });
    }
  }

  return items;
}

/** Sorts rooms so low-confidence or missing-measurement rooms appear first for owner review. */
export function sortRoomsAttentionFirst(rooms: RoomSpec[]): RoomSpec[] {
  const rank = (r: RoomSpec): number => {
    if (r.confidence === 'low' || r.widthM === null || r.lengthM === null) return 0;
    if (r.confidence === 'medium') return 1;
    return 2;
  };
  return [...rooms].sort((a, b) => rank(a) - rank(b));
}

/** Recomputes derived room areaSqM when widthM and lengthM are both positive numbers. */
export function withUpdatedRoomMetrics(room: RoomSpec, patch: Partial<RoomSpec>): RoomSpec {
  const next: RoomSpec = { ...room, ...patch };
  if (
    ('widthM' in patch || 'lengthM' in patch) &&
    typeof next.widthM === 'number' &&
    next.widthM > 0 &&
    typeof next.lengthM === 'number' &&
    next.lengthM > 0
  ) {
    next.areaSqM = Math.round(next.widthM * next.lengthM * 100) / 100;
  }
  return next;
}

/** Creates an immutable confirmed PlanVersion payload after strict contract validation. */
export function buildConfirmedPlanVersion(params: {
  planData: PlanData;
  parentVersionId: string | null;
  existingVersionCount: number;
  reason: string;
  source?: 'owner_confirmation' | 'accepted_fix' | 'undo_revert';
}): PlanVersion {
  const validation = validatePlanData(params.planData);
  if (!validation.ok) {
    throw new Error(`INVALID_PLAN_DATA:${validation.errors.join(' | ')}`);
  }

  const versionNumber = Math.max(1, params.existingVersionCount + 1);
  const versionId = `v${versionNumber}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    versionId,
    versionNumber,
    parentVersionId: params.parentVersionId,
    source: params.source || 'owner_confirmation',
    confirmedByOwner: true,
    reason: params.reason.trim().slice(0, 500) || 'Owner confirmed plan measurements',
    planData: params.planData,
    createdAt: new Date().toISOString()
  };
}

/** Lists all immutable versions for a project (newest first, single getDocs read). */
export async function listPlanVersions(
  db: Firestore,
  sessionId: string,
  projectId: string
): Promise<PlanVersion[]> {
  const colRef = collection(db, 'sessions', sessionId, 'projects', projectId, 'versions');
  const q = query(colRef, orderBy('versionNumber', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as PlanVersion);
}

/** Saves an immutable owner-confirmed version and updates ProjectRecord.currentVersionId. */
export async function saveConfirmedPlanVersion(
  db: Firestore,
  sessionId: string,
  projectId: string,
  params: {
    planData: PlanData;
    parentVersionId: string | null;
    existingVersionCount: number;
    reason?: string;
    source?: 'owner_confirmation' | 'accepted_fix' | 'undo_revert';
  }
): Promise<PlanVersion> {
  const version = buildConfirmedPlanVersion({
    planData: params.planData,
    parentVersionId: params.parentVersionId,
    existingVersionCount: params.existingVersionCount,
    reason: params.reason || 'Owner confirmed extracted plan measurements',
    source: params.source
  });

  const versionRef = doc(db, 'sessions', sessionId, 'projects', projectId, 'versions', version.versionId);
  await setDoc(versionRef, version);

  const projRef = doc(db, 'sessions', sessionId, 'projects', projectId);
  await updateDoc(projRef, {
    currentVersionId: version.versionId,
    updatedAt: version.createdAt
  });

  return version;
}

/** Helper factory for owner adding a new blank room row in metres. */
export function createEmptyRoom(floorNumber = 1): RoomSpec {
  return {
    roomId: `room_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: 'New Room',
    roomType: 'bedroom',
    floorNumber,
    widthM: 3.0,
    lengthM: 3.5,
    areaSqM: 10.5,
    ceilingHeightM: null,
    confidence: 'high'
  };
}

/** Helper factory for owner adding a new window row in metres. */
export function createEmptyWindow(roomId: string): WindowSpec {
  return {
    windowId: `win_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    roomId,
    wallSide: 'N',
    opensTo: 'exterior',
    widthM: 1.2,
    heightM: 1.2,
    sillHeightM: 0.9,
    areaSqM: 1.44,
    positionRatio: 0.5,
    confidence: 'high'
  };
}

/** Helper factory for owner adding a new door row in metres. */
export function createEmptyDoor(roomId: string): DoorSpec {
  return {
    doorId: `door_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    roomId,
    wallSide: 'internal',
    widthM: 0.9,
    heightM: 2.1,
    positionRatio: 0.5,
    confidence: 'high'
  };
}

/** Helper factory for owner adding a new stair row in metres. */
export function createEmptyStair(): StairSpec {
  return {
    stairId: `stair_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    widthM: 1.0,
    riserM: 0.16,
    treadM: 0.28,
    headroomM: 2.2,
    confidence: 'high'
  };
}

/** Creates an empty manual PlanData draft (null measurements until entered by Owner). */
export function createBlankManualPlanData(areaContext: string | null = null): PlanData {
  return {
    floorsCount: 1,
    areaContext,
    northDirectionDeg: null,
    northConfidence: 'low',
    plot: {
      widthM: null,
      depthM: null,
      areaSqM: null,
      confidence: 'low'
    },
    buildingOutline: {
      widthM: null,
      depthM: null,
      footprintSqM: null,
      buildingHeightM: null,
      setbacksM: {
        frontM: null,
        rearM: null,
        leftSideM: null,
        rightSideM: null
      },
      confidence: 'low'
    },
    rooms: [
      {
        roomId: 'room_manual_1',
        name: 'Bedroom 1',
        roomType: 'bedroom',
        floorNumber: 1,
        widthM: null,
        lengthM: null,
        areaSqM: null,
        ceilingHeightM: null,
        confidence: 'low'
      }
    ],
    doors: [],
    windows: [],
    stairs: [],
    unknownItems: ['Entered manually from uploaded drawing — verify all dimensions in metres (m).']
  };
}
