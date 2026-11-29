import { collection, doc, getDocs, setDoc, type Firestore } from 'firebase/firestore';
import type { FixProposal } from '../../contract/types';

/** Saves an owner decision (accepted or rejected) on a FixProposal in Firestore without mutating PlanData. */
export async function saveFixDecision(
  db: Firestore,
  sessionId: string,
  projectId: string,
  proposal: FixProposal
): Promise<void> {
  const record: FixProposal = {
    proposalId: proposal.proposalId,
    versionId: proposal.versionId,
    findingId: proposal.findingId,
    structuralAskEngineer: proposal.structuralAskEngineer,
    title: proposal.title.slice(0, 300),
    reason: proposal.reason.slice(0, 1200),
    change: proposal.change,
    status: proposal.status
  };
  await setDoc(
    doc(db, 'sessions', sessionId, 'projects', projectId, 'proposals', proposal.proposalId),
    record
  );
}

/** Lists persisted proposal decisions (rejected/accepted) for a project. */
export async function listFixDecisions(
  db: Firestore,
  sessionId: string,
  projectId: string
): Promise<FixProposal[]> {
  const snap = await getDocs(
    collection(db, 'sessions', sessionId, 'projects', projectId, 'proposals')
  );
  return snap.docs.map((d) => d.data() as FixProposal);
}
