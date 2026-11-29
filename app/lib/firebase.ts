import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

export interface FirebaseBundle {
  configured: boolean;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  projectId: string | null;
  sessionUser: User | null;
  authNotice: string | null;
}

/**
 * Fetches Firebase public config from the server.
 * When readOnlyPublic=true (public share-link route), connects to Firestore WITHOUT signing in.
 */
export async function initFirebaseFromServer(readOnlyPublic = false): Promise<FirebaseBundle> {
  const res = await fetch('/api/firebase-config');
  if (!res.ok) {
    return {
      configured: false,
      app: null,
      auth: null,
      db: null,
      projectId: null,
      sessionUser: null,
      authNotice: null
    };
  }
  const data = await res.json();
  if (!data?.configured || !data?.config) {
    return {
      configured: false,
      app: null,
      auth: null,
      db: null,
      projectId: null,
      sessionUser: null,
      authNotice: null
    };
  }

  const cfg = data.config;
  const existingApps = getApps();
  const app =
    existingApps.length > 0
      ? existingApps[0]
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          appId: cfg.appId
        });
  const auth = getAuth(app);
  const db = cfg.firestoreDatabaseId
    ? getFirestore(app, cfg.firestoreDatabaseId)
    : getFirestore(app);

  if (readOnlyPublic) {
    return {
      configured: true,
      app,
      auth: null,
      db,
      projectId: cfg.projectId,
      sessionUser: null,
      authNotice: null
    };
  }

  let sessionUser: User | null = auth.currentUser;
  let authNotice: string | null = null;
  if (!sessionUser) {
    try {
      const cred = await signInAnonymously(auth);
      sessionUser = cred.user;
    } catch (err) {
      authNotice =
        err instanceof Error
          ? `Silent Firebase session unavailable (${err.message}). Enable Anonymous sign-in in Firebase Auth.`
          : 'Silent Firebase session unavailable.';
    }
  }

  return {
    configured: true,
    app,
    auth,
    db,
    projectId: cfg.projectId,
    sessionUser,
    authNotice
  };
}
