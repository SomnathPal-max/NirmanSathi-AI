import { deleteUser, signOut, type Auth, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore
} from 'firebase/firestore';
import type {
  Finding,
  Lang,
  PlanVersion,
  SharePacket,
  SharePacketSnapshot,
  SiteStudy
} from '../../contract/types';
import { collectBuilderQuestions } from '../../rule-engine/findingTemplates';

/** Generates an unguessable 32-char URL-safe random token using Web Crypto. */
export function generateShareToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let out = '';
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
  for (const b of bytes) {
    out += alphabet[b % alphabet.length];
  }
  return out;
}

/** Builds a clean read-only SharePacketSnapshot with zero image blobs or API secrets. */
export function buildSharePacketSnapshot(params: {
  projectTitle: string;
  latestVersion: PlanVersion;
  findings: Finding[];
  siteStudy: SiteStudy | null;
  lang: Lang;
}): SharePacketSnapshot {
  const builderQuestions = collectBuilderQuestions(params.findings).map(
    (q) => `[${q.label}] ${q.question} (${q.source})`
  );

  const siteStudySummary = params.siteStudy
    ? {
        siteHints: [...params.siteStudy.siteHints],
        airHint: params.siteStudy.airHint,
        sunSummary: params.siteStudy.sunSummary
      }
    : null;

  return {
    projectTitle: (params.projectTitle || 'My House Plan').trim().slice(0, 180),
    versionNumber: params.latestVersion.versionNumber,
    planData: JSON.parse(JSON.stringify(params.latestVersion.planData)),
    findings: JSON.parse(JSON.stringify(params.findings)),
    builderQuestions,
    siteStudySummary,
    language: params.lang
  };
}

/** Saves a new active public share link packet in Cloud Firestore. */
export async function createSharePacket(
  db: Firestore,
  params: {
    projectId: string;
    sessionId: string;
    snapshot: SharePacketSnapshot;
  }
): Promise<SharePacket> {
  const token = generateShareToken();
  const now = new Date().toISOString();
  const packet: SharePacket = {
    token,
    projectId: params.projectId,
    sessionId: params.sessionId,
    active: true,
    snapshot: params.snapshot,
    createdAt: now,
    updatedAt: now
  };
  await setDoc(doc(db, 'shares', token), packet);
  return packet;
}

/** Turns a share link off or back on in Firestore. */
export async function setSharePacketActive(
  db: Firestore,
  token: string,
  active: boolean
): Promise<void> {
  await updateDoc(doc(db, 'shares', token), {
    active,
    updatedAt: new Date().toISOString()
  });
}

/** Lists share links created by this session for a project. */
export async function listSharesForSessionProject(
  db: Firestore,
  sessionId: string,
  projectId: string
): Promise<SharePacket[]> {
  const q = query(
    collection(db, 'shares'),
    where('sessionId', '==', sessionId),
    where('projectId', '==', projectId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as SharePacket);
}

/** Loads a public share packet without signing in (fails cleanly if turned off or missing). */
export async function loadPublicSharePacket(
  db: Firestore,
  token: string
): Promise<{ status: 'active'; packet: SharePacket } | { status: 'revoked_or_missing' }> {
  if (!token || token.length < 16) {
    return { status: 'revoked_or_missing' };
  }
  try {
    const snap = await getDoc(doc(db, 'shares', token));
    if (!snap.exists()) {
      return { status: 'revoked_or_missing' };
    }
    const packet = snap.data() as SharePacket;
    if (!packet.active) {
      return { status: 'revoked_or_missing' };
    }
    return { status: 'active', packet };
  } catch {
    return { status: 'revoked_or_missing' };
  }
}

export interface DeleteAllResult {
  completed: boolean;
  deletedCount: number;
  remainingCount: number;
  quotaInterrupted: boolean;
}

const MAX_DELETE_BATCH_SIZE = 20;

async function commitRefsInSmallBatches(
  db: Firestore,
  refs: DocumentReference[],
  onProgress?: (deletedSoFar: number, total: number) => void
): Promise<{ deleted: number; interruptedByQuota: boolean }> {
  let deleted = 0;
  for (let i = 0; i < refs.length; i += MAX_DELETE_BATCH_SIZE) {
    const slice = refs.slice(i, i + MAX_DELETE_BATCH_SIZE);
    const batch = writeBatch(db);
    for (const r of slice) {
      batch.delete(r);
    }
    try {
      await batch.commit();
      deleted += slice.length;
      onProgress?.(deleted, refs.length);
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('resource-exhausted') || msg.includes('quota')) {
        return { deleted, interruptedByQuota: true };
      }
      throw err;
    }
  }
  return { deleted, interruptedByQuota: false };
}

/**
 * Deletes every file, photo, site study, proposal decision, finding, immutable version,
 * project, daily counter, session metadata doc, and share packet in safe batches <= 20 docs,
 * verifies deletion via fresh reads, and deletes/clears the auth session.
 */
export async function deleteAllOwnerDataBatched(
  db: Firestore,
  auth: Auth | null,
  sessionUser: User | null,
  onProgress?: (deletedSoFar: number, total: number) => void
): Promise<DeleteAllResult> {
  if (!sessionUser) {
    return { completed: true, deletedCount: 0, remainingCount: 0, quotaInterrupted: false };
  }
  const uid = sessionUser.uid;
  const refsToDelete: DocumentReference[] = [];

  // 1. Collect share packets owned by this session
  const shareSnap = await getDocs(query(collection(db, 'shares'), where('sessionId', '==', uid)));
  for (const d of shareSnap.docs) refsToDelete.push(d.ref);

  // 2. Collect project subcollections in bottom-up order
  const projSnap = await getDocs(collection(db, 'sessions', uid, 'projects'));
  for (const projDoc of projSnap.docs) {
    const pid = projDoc.id;
    const subNames = ['planFiles', 'sitePhotos', 'siteStudy', 'proposals'] as const;
    for (const sub of subNames) {
      const snap = await getDocs(collection(db, 'sessions', uid, 'projects', pid, sub));
      for (const d of snap.docs) refsToDelete.push(d.ref);
    }
    const verSnap = await getDocs(collection(db, 'sessions', uid, 'projects', pid, 'versions'));
    for (const vDoc of verSnap.docs) {
      const findSnap = await getDocs(
        collection(db, 'sessions', uid, 'projects', pid, 'versions', vDoc.id, 'findings')
      );
      for (const f of findSnap.docs) refsToDelete.push(f.ref);
      refsToDelete.push(vDoc.ref);
    }
    refsToDelete.push(projDoc.ref);
  }

  // 3. Collect daily counters and session meta
  const counterSnap = await getDocs(collection(db, 'sessions', uid, 'dailyCounters'));
  for (const d of counterSnap.docs) refsToDelete.push(d.ref);

  const metaSnap = await getDocs(collection(db, 'sessions', uid, 'meta'));
  for (const d of metaSnap.docs) refsToDelete.push(d.ref);

  const batchOut = await commitRefsInSmallBatches(db, refsToDelete, onProgress);

  // 4. Verify zero remaining owner records in Firestore
  const [remProj, remShares, remMeta] = await Promise.all([
    getDocs(collection(db, 'sessions', uid, 'projects')),
    getDocs(query(collection(db, 'shares'), where('sessionId', '==', uid))),
    getDocs(collection(db, 'sessions', uid, 'meta'))
  ]);
  const remainingCount = remProj.size + remShares.size + remMeta.size;
  const completed = !batchOut.interruptedByQuota && remainingCount === 0;

  if (completed && auth && sessionUser) {
    try {
      await deleteUser(sessionUser);
    } catch {
      await signOut(auth).catch(() => {});
    }
  }

  return {
    completed,
    deletedCount: batchOut.deleted,
    remainingCount,
    quotaInterrupted: batchOut.interruptedByQuota
  };
}
