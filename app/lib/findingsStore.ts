import {
  collection,
  doc,
  getDocs,
  writeBatch,
  type Firestore
} from 'firebase/firestore';
import type { Finding } from '../../contract/types';
import { validateFinding } from '../../contract/validators';

/** Loads persisted findings for a specific confirmed version from Firestore (single read). */
export async function listFindingsForVersion(
  db: Firestore,
  sessionId: string,
  projectId: string,
  versionId: string
): Promise<Finding[]> {
  const colRef = collection(
    db,
    'sessions',
    sessionId,
    'projects',
    projectId,
    'versions',
    versionId,
    'findings'
  );
  const snap = await getDocs(colRef);
  return snap.docs.map((d) => d.data() as Finding);
}

/** Saves all findings for a confirmed version in one Firestore batch write. */
export async function saveFindingsForVersion(
  db: Firestore,
  sessionId: string,
  projectId: string,
  versionId: string,
  findings: Finding[]
): Promise<Finding[]> {
  const batch = writeBatch(db);
  const safeFindings: Finding[] = [];

  for (const f of findings) {
    const check = validateFinding(f);
    if (!check.ok) {
      throw new Error(`INVALID_FINDING:${f.findingId}:${check.errors.join(' | ')}`);
    }
    const cleanFinding: Finding = { ...f, versionId };
    safeFindings.push(cleanFinding);
    const ref = doc(
      db,
      'sessions',
      sessionId,
      'projects',
      projectId,
      'versions',
      versionId,
      'findings',
      cleanFinding.findingId
    );
    batch.set(ref, cleanFinding);
  }

  await batch.commit();
  return safeFindings;
}
