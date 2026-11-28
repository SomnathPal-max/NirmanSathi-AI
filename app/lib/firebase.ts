import { initializeApp, type FirebaseApp } from 'firebase/app';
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

/** Fetches Firebase public config from the server and opens a silent session without a login wall. */
export async function initFirebaseFromServer(): Promise<FirebaseBundle> {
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
  const app = initializeApp({
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain,
    projectId: cfg.projectId,
    appId: cfg.appId
  });
  const auth = getAuth(app);
  const db = cfg.firestoreDatabaseId
    ? getFirestore(app, cfg.firestoreDatabaseId)
    : getFirestore(app);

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
