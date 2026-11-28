import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  type Firestore
} from 'firebase/firestore';
import {
  DEFAULT_PROJECT_LIMITS,
  type DailyUsageCounter,
  type Lang,
  type ProjectNeeds,
  type ProjectRecord
} from '../../contract/types';
import { canCreateProject, getUtcDateKey } from './limits';

export interface SessionMeta {
  sessionId: string;
  language: Lang;
  consentAccepted: boolean;
  consentAcceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewProjectInput {
  title: string;
  city: string;
  uploadLocation: string | null;
  needs: ProjectNeeds;
  builderNotes: string;
  language: Lang;
}

/** Loads session preferences (language & consent state) from Firestore. */
export async function loadSessionMeta(
  db: Firestore,
  sessionId: string
): Promise<SessionMeta | null> {
  const ref = doc(db, 'sessions', sessionId, 'meta', 'prefs');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as SessionMeta;
}

/** Saves language choice and consent state to Firestore under sessions/{sessionId}/meta/prefs. */
export async function saveSessionMeta(
  db: Firestore,
  sessionId: string,
  patch: { language: Lang; consentAccepted: boolean; consentAcceptedAt: string | null }
): Promise<SessionMeta> {
  const ref = doc(db, 'sessions', sessionId, 'meta', 'prefs');
  const existing = await getDoc(ref);
  const now = new Date().toISOString();
  const createdAt = existing.exists() ? String(existing.data().createdAt || now) : now;
  const record: SessionMeta = {
    sessionId,
    language: patch.language,
    consentAccepted: patch.consentAccepted,
    consentAcceptedAt: patch.consentAcceptedAt,
    createdAt,
    updatedAt: now
  };
  await setDoc(ref, record);
  return record;
}

/** Fetches all projects belonging to the current session (single getDocs read). */
export async function listProjects(
  db: Firestore,
  sessionId: string
): Promise<ProjectRecord[]> {
  const colRef = collection(db, 'sessions', sessionId, 'projects');
  const q = query(colRef, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as ProjectRecord);
}

/** Creates a new project in Firestore after verifying the free project cap. */
export async function createProject(
  db: Firestore,
  sessionId: string,
  input: NewProjectInput,
  currentCount: number
): Promise<ProjectRecord> {
  if (!canCreateProject(currentCount, DEFAULT_PROJECT_LIMITS)) {
    throw new Error('PROJECT_CAP_REACHED');
  }
  const title = input.title.trim();
  const city = input.city.trim() || 'Kolkata';
  if (!title) {
    throw new Error('PROJECT_TITLE_REQUIRED');
  }

  const projectId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const record: ProjectRecord = {
    projectId,
    sessionId,
    title: title.slice(0, 120),
    city: city.slice(0, 80),
    uploadLocation: input.uploadLocation ? input.uploadLocation.trim().slice(0, 120) : null,
    needs: {
      plotSizeSqM: input.needs.plotSizeSqM,
      city: city.slice(0, 80),
      floors: Math.max(1, Math.min(50, Math.round(input.needs.floors || 1))),
      budgetInr: input.needs.budgetInr,
      familySize: input.needs.familySize
    },
    builderNotes: input.builderNotes.trim().slice(0, 2000),
    currentVersionId: null,
    language: input.language,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, 'sessions', sessionId, 'projects', projectId), record);
  return record;
}

/** Loads today's daily allowance counter (or initializes a zeroed counter). */
export async function loadDailyCounter(
  db: Firestore,
  sessionId: string,
  dateKey: string = getUtcDateKey()
): Promise<DailyUsageCounter> {
  const ref = doc(db, 'sessions', sessionId, 'dailyCounters', dateKey);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data() as DailyUsageCounter;
  }
  return {
    sessionId,
    dateKey,
    planReadingsUsed: 0,
    findingWordsUsed: 0,
    voiceWalksUsed: 0,
    openMeteoLookupsByProject: {}
  };
}

/** Increments and persists a single daily usage counter in Firestore for the current session. */
export async function incrementDailyCounter(
  db: Firestore,
  sessionId: string,
  step: 'plan_reading' | 'finding_words' | 'voice_walk',
  dateKey: string = getUtcDateKey()
): Promise<DailyUsageCounter> {
  const existing = await loadDailyCounter(db, sessionId, dateKey);
  const updated: DailyUsageCounter = {
    ...existing,
    planReadingsUsed:
      step === 'plan_reading' ? existing.planReadingsUsed + 1 : existing.planReadingsUsed,
    findingWordsUsed:
      step === 'finding_words' ? existing.findingWordsUsed + 1 : existing.findingWordsUsed,
    voiceWalksUsed:
      step === 'voice_walk' ? existing.voiceWalksUsed + 1 : existing.voiceWalksUsed
  };
  await setDoc(doc(db, 'sessions', sessionId, 'dailyCounters', dateKey), updated);
  return updated;
}
