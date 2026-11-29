import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  type Firestore
} from 'firebase/firestore';
import {
  DEFAULT_PROJECT_LIMITS,
  type DailyUsageCounter,
  type SitePhotoRecord,
  type SitePhotoSlot,
  type SiteStudy
} from '../../contract/types';
import { validateSiteStudy } from '../../contract/validators';
import { getUtcDateKey } from './limits';
import { loadDailyCounter } from './projects';

/** Creates an empty default SiteStudy object for a project. */
export function createEmptySiteStudy(projectId: string): SiteStudy {
  return {
    projectId,
    photos: [],
    quickAnswers: {
      monsoonWaterLogging: 'unknown',
      roadNoisy: 'unknown',
      windDirection: 'unknown'
    },
    environmentNotes: [],
    location: null,
    airHint: null,
    sunSummary: null,
    voiceNotes: [],
    siteHints: [],
    updatedAt: new Date().toISOString()
  };
}

/** Loads site photos stored individually (< 950 KB each) for a project. */
export async function listSitePhotos(
  db: Firestore,
  sessionId: string,
  projectId: string
): Promise<SitePhotoRecord[]> {
  const snap = await getDocs(
    collection(db, 'sessions', sessionId, 'projects', projectId, 'sitePhotos')
  );
  return snap.docs.map((d) => d.data() as SitePhotoRecord);
}

/** Saves one shrunk site photo (<= 1,024 px, < 950 KB) into Firestore after checking photo cap. */
export async function saveSitePhoto(
  db: Firestore,
  sessionId: string,
  projectId: string,
  photo: { slot: SitePhotoSlot; dataUrl: string; bytes: number },
  existingCount: number,
  maxPhotos = DEFAULT_PROJECT_LIMITS.maxPhotosPerProject
): Promise<SitePhotoRecord> {
  if (existingCount >= maxPhotos) {
    throw new Error(`PHOTO_LIMIT_EXCEEDED:${maxPhotos}`);
  }
  const photoId = `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const record: SitePhotoRecord = {
    photoId,
    slot: photo.slot,
    dataUrl: photo.dataUrl,
    bytes: photo.bytes,
    capturedAt: new Date().toISOString()
  };
  await setDoc(
    doc(db, 'sessions', sessionId, 'projects', projectId, 'sitePhotos', photoId),
    record
  );
  return record;
}

/** Deletes one uploaded site photo from Firestore. */
export async function deleteSitePhoto(
  db: Firestore,
  sessionId: string,
  projectId: string,
  photoId: string
): Promise<void> {
  await deleteDoc(doc(db, 'sessions', sessionId, 'projects', projectId, 'sitePhotos', photoId));
}

/** Loads SiteStudy metadata for a project (single getDoc read). */
export async function loadSiteStudy(
  db: Firestore,
  sessionId: string,
  projectId: string
): Promise<SiteStudy | null> {
  const ref = doc(db, 'sessions', sessionId, 'projects', projectId, 'siteStudy', 'current');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as SiteStudy;
}

/** Saves SiteStudy metadata into Firestore (strips large photo dataUrls so doc stays well below 1 MiB). */
export async function saveSiteStudy(
  db: Firestore,
  sessionId: string,
  projectId: string,
  study: SiteStudy
): Promise<SiteStudy> {
  const valid = validateSiteStudy(study);
  if (!valid.ok) {
    throw new Error(`INVALID_SITE_STUDY:${valid.errors.join(' | ')}`);
  }

  const sanitized: SiteStudy = {
    ...study,
    projectId,
    // Store slim photo metadata on siteStudy/current; actual shrunk JPEGs live in sitePhotos/{photoId}
    photos: study.photos.slice(0, DEFAULT_PROJECT_LIMITS.maxPhotosPerProject).map((p) => ({
      ...p,
      dataUrl: ''
    })),
    updatedAt: new Date().toISOString()
  };

  await setDoc(
    doc(db, 'sessions', sessionId, 'projects', projectId, 'siteStudy', 'current'),
    sanitized
  );
  return sanitized;
}

/** Checks whether Open-Meteo air lookup allowance remains today for this project (max 1/project/day). */
export function canFetchOpenMeteoToday(
  counter: DailyUsageCounter,
  projectId: string,
  maxPerProjectPerDay = DEFAULT_PROJECT_LIMITS.maxOpenMeteoLookupsPerProjectPerDay
): boolean {
  const used = counter.openMeteoLookupsByProject?.[projectId] || 0;
  return used < maxPerProjectPerDay;
}

/** Increments today's Open-Meteo air lookup count for one project in dailyCounters. */
export async function recordOpenMeteoLookup(
  db: Firestore,
  sessionId: string,
  projectId: string,
  dateKey: string = getUtcDateKey()
): Promise<DailyUsageCounter> {
  const existing = await loadDailyCounter(db, sessionId, dateKey);
  const current = existing.openMeteoLookupsByProject?.[projectId] || 0;
  const updated: DailyUsageCounter = {
    ...existing,
    openMeteoLookupsByProject: {
      ...(existing.openMeteoLookupsByProject || {}),
      [projectId]: current + 1
    }
  };
  await setDoc(doc(db, 'sessions', sessionId, 'dailyCounters', dateKey), updated);
  return updated;
}
