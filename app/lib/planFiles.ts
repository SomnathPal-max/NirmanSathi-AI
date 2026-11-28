import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Firestore
} from 'firebase/firestore';
import { DEFAULT_PROJECT_LIMITS, type PlanFileRecord } from '../../contract/types';
import { FIRESTORE_DOC_LIMIT_BYTES } from './imageShrink';

export const FIRESTORE_TOTAL_FREE_BYTES = 1024 * 1024 * 1024; // 1 GiB Spark total

export interface PlanPageInput {
  pageNumber: number;
  mimeType: string;
  originalBytes: number;
  shrunkBytes: number;
  widthPx: number;
  heightPx: number;
  dataUrl: string;
}

export interface ProjectStorageSummary {
  pageCount: number;
  maxPages: number;
  totalShrunkBytes: number;
  totalOriginalBytes: number;
  percentOfSingleDocLimitMax: number;
  percentOfTotalFreeDb: number;
}

/** Computes honest storage metrics for uploaded pages against Firestore limits. */
export function computeProjectStorageSummary(
  files: Pick<PlanFileRecord, 'originalBytes' | 'shrunkBytes'>[],
  maxPages: number = DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject
): ProjectStorageSummary {
  const totalShrunkBytes = files.reduce((acc, f) => acc + f.shrunkBytes, 0);
  const totalOriginalBytes = files.reduce((acc, f) => acc + f.originalBytes, 0);
  const largestPage = files.reduce((max, f) => Math.max(max, f.shrunkBytes), 0);

  return {
    pageCount: files.length,
    maxPages,
    totalShrunkBytes,
    totalOriginalBytes,
    percentOfSingleDocLimitMax: Number(((largestPage / FIRESTORE_DOC_LIMIT_BYTES) * 100).toFixed(1)),
    percentOfTotalFreeDb: Number(((totalShrunkBytes / FIRESTORE_TOTAL_FREE_BYTES) * 100).toFixed(4))
  };
}

/** Lists saved plan pages for a project ordered by pageNumber (single getDocs read). */
export async function listPlanFiles(
  db: Firestore,
  sessionId: string,
  projectId: string
): Promise<PlanFileRecord[]> {
  const colRef = collection(db, 'sessions', sessionId, 'projects', projectId, 'planFiles');
  const q = query(colRef, orderBy('pageNumber', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as PlanFileRecord);
}

/** Saves shrunk plan pages into Firestore while enforcing maxPlanPagesPerProject. */
export async function savePlanFiles(
  db: Firestore,
  sessionId: string,
  projectId: string,
  pages: PlanPageInput[],
  existingCount: number,
  maxPages: number = DEFAULT_PROJECT_LIMITS.maxPlanPagesPerProject
): Promise<PlanFileRecord[]> {
  if (existingCount + pages.length > maxPages) {
    throw new Error(`PAGE_LIMIT_EXCEEDED:${maxPages}`);
  }

  const saved: PlanFileRecord[] = [];
  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    const pageNum = existingCount + i + 1;
    const fileId = `page_${pageNum}_${Date.now()}`;
    const record: PlanFileRecord = {
      fileId,
      projectId,
      pageNumber: pageNum,
      mimeType: page.mimeType,
      originalBytes: page.originalBytes,
      shrunkBytes: page.shrunkBytes,
      widthPx: page.widthPx,
      heightPx: page.heightPx,
      dataUrl: page.dataUrl,
      uploadedAt: new Date().toISOString()
    };

    await setDoc(
      doc(db, 'sessions', sessionId, 'projects', projectId, 'planFiles', fileId),
      record
    );
    saved.push(record);
  }
  return saved;
}

/** Deletes a single plan page from Firestore. */
export async function deletePlanFile(
  db: Firestore,
  sessionId: string,
  projectId: string,
  fileId: string
): Promise<void> {
  await deleteDoc(doc(db, 'sessions', sessionId, 'projects', projectId, 'planFiles', fileId));
}

/** Updates optional area/location and builder notes on an existing project. */
export async function updateProjectNotesAndLocation(
  db: Firestore,
  sessionId: string,
  projectId: string,
  patch: { uploadLocation: string | null; builderNotes: string }
): Promise<void> {
  const ref = doc(db, 'sessions', sessionId, 'projects', projectId);
  await updateDoc(ref, {
    uploadLocation: patch.uploadLocation ? patch.uploadLocation.trim().slice(0, 120) : null,
    builderNotes: patch.builderNotes.trim().slice(0, 2000),
    updatedAt: new Date().toISOString()
  });
}
