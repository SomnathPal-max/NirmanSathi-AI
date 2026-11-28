import React, { useEffect, useState } from 'react';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { COPY, type Lang } from './i18n';
import { initFirebaseFromServer, type FirebaseBundle } from './lib/firebase';
import {
  FIRESTORE_DOC_LIMIT_BYTES,
  shrinkImageFile,
  type ShrunkImageResult
} from './lib/imageShrink';
import { PreviewCanvas } from '../viewer-3d/PreviewCanvas';

interface SmokeRecord {
  note: string;
  ownerUid: string;
  updatedAtText?: string;
}

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const t = COPY[lang];

  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [geminiKeyConfigured, setGeminiKeyConfigured] = useState<boolean | null>(null);
  const [firebase, setFirebase] = useState<FirebaseBundle | null>(null);

  const [noteInput, setNoteInput] = useState('');
  const [savedRecord, setSavedRecord] = useState<SmokeRecord | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [dbBusy, setDbBusy] = useState(false);

  const [shrunk, setShrunk] = useState<ShrunkImageResult | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [readBackImage, setReadBackImage] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setServerOk(Boolean(d?.ok)))
      .catch(() => setServerOk(false));

    fetch('/api/gemini-status')
      .then((r) => r.json())
      .then((d) => setGeminiKeyConfigured(Boolean(d?.keyConfigured)))
      .catch(() => setGeminiKeyConfigured(false));

    initFirebaseFromServer()
      .then((bundle) => setFirebase(bundle))
      .catch(() =>
        setFirebase({
          configured: false,
          app: null,
          auth: null,
          db: null,
          projectId: null,
          sessionUser: null,
          authNotice: null
        })
      );
  }, []);

  const sessionUid = firebase?.sessionUser?.uid || null;

  const handleSaveAndRead = async () => {
    if (!firebase?.db || !sessionUid) return;
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setDbError('Enter a short note before saving.');
      return;
    }
    setDbBusy(true);
    setDbError(null);
    try {
      const ref = doc(firebase.db, 'users', sessionUid, 'smokeTests', 'day0');
      const existing = await getDoc(ref);
      const createdAt = existing.exists() ? existing.data().createdAt : serverTimestamp();
      await setDoc(ref, {
        ownerUid: sessionUid,
        note: trimmed,
        createdAt,
        updatedAt: serverTimestamp()
      });
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setSavedRecord({
          note: String(data.note || ''),
          ownerUid: String(data.ownerUid || ''),
          updatedAtText: new Date().toLocaleTimeString()
        });
      }
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Firestore read/write failed.');
    } finally {
      setDbBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    setReadBackImage(null);
    try {
      const result = await shrinkImageFile(file, 1024);
      setShrunk(result);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Failed to shrink image.');
    }
  };

  const handleSaveShrunkImage = async () => {
    if (!firebase?.db || !sessionUid || !shrunk) return;
    setDbBusy(true);
    setImgError(null);
    try {
      const ref = doc(firebase.db, 'users', sessionUid, 'smokeTests', 'day0Image');
      const existing = await getDoc(ref);
      const createdAt = existing.exists() ? existing.data().createdAt : serverTimestamp();
      await setDoc(ref, {
        ownerUid: sessionUid,
        note: `Shrunk ${shrunk.width}x${shrunk.height}`,
        imageBase64: shrunk.dataUrl,
        imageMimeType: shrunk.mimeType,
        imageBytes: shrunk.base64Bytes,
        createdAt,
        updatedAt: serverTimestamp()
      });
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        setReadBackImage(String(data.imageBase64 || ''));
      }
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Failed to save image in Firestore.');
    } finally {
      setDbBusy(false);
    }
  };

  const firestorePct = shrunk
    ? ((shrunk.base64Bytes / FIRESTORE_DOC_LIMIT_BYTES) * 100).toFixed(1)
    : null;

  return (
    <main className="laptop-shell">
      <header className="top-bar">
        <div>
          <h1 className="brand">{t.title}</h1>
          <div className="muted">{t.subtitle}</div>
        </div>
        <div className="lang-group" role="group" aria-label="Language">
          {(['en', 'hi', 'bn'] as Lang[]).map((code) => (
            <button
              key={code}
              type="button"
              className={`lang-btn ${lang === code ? 'active' : ''}`}
              onClick={() => setLang(code)}
            >
              {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
            </button>
          ))}
        </div>
      </header>

      <section className="card safety-banner">
        <p style={{ margin: '0 0 6px 0', fontWeight: 600 }}>{t.safetyLine}</p>
        <p style={{ margin: 0, fontSize: '0.9rem' }}>{t.consentNote}</p>
      </section>

      <div className="workspace-grid">
        <div className="stack-col">
          <section className="card">
            <h2>{t.d2Heading}</h2>
            <div className="status-row">
              <span>{t.serverStatus}</span>
              <span className={`badge ${serverOk ? 'badge-ok' : 'badge-warn'}`}>
                {serverOk ? t.ok : t.notYet}
              </span>
            </div>
            <div className="status-row">
              <span>{t.firebaseStatus}</span>
              <span className={`badge ${firebase?.configured ? 'badge-ok' : 'badge-warn'}`}>
                {firebase?.configured ? `${t.configured} (${firebase.projectId})` : t.waitingSetup}
              </span>
            </div>
            <div className="status-row">
              <span>{t.geminiKeyStatus}</span>
              <span className={`badge ${geminiKeyConfigured ? 'badge-ok' : 'badge-warn'}`}>
                {geminiKeyConfigured ? t.configured : t.waitingSetup}
              </span>
            </div>

            {firebase?.authNotice && <div className="error-box">{firebase.authNotice}</div>}

            {firebase?.configured && sessionUid && (
              <div style={{ marginTop: 10 }}>
                <input
                  type="text"
                  className="input-text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={t.notePlaceholder}
                  maxLength={500}
                />
                <button
                  type="button"
                  className="btn"
                  onClick={handleSaveAndRead}
                  disabled={dbBusy}
                >
                  {t.saveAndReadBtn}
                </button>
              </div>
            )}

            {dbError && <div className="error-box">{dbError}</div>}

            {savedRecord && (
              <div style={{ marginTop: 10 }} data-testid="firestore-readback">
                <strong>{t.savedRecordTitle}</strong>
                <div>{savedRecord.note}</div>
                <div className="muted">
                  uid: {savedRecord.ownerUid} ({savedRecord.updatedAtText})
                </div>
              </div>
            )}
          </section>

          <section className="card">
            <h2>{t.d7Heading}</h2>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }}>
              {t.pickImageLabel}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                data-testid="d7-image-input"
                style={{ display: 'block', marginTop: 8, width: '100%' }}
              />
            </label>

            {imgError && <div className="error-box">{imgError}</div>}

            {shrunk && (
              <div style={{ marginTop: 10 }} data-testid="d7-shrink-summary">
                <div style={{ fontWeight: 600 }}>{t.shrinkResult}</div>
                <div className="muted">
                  {shrunk.originalWidth}×{shrunk.originalHeight} px ({(shrunk.originalBytes / 1024).toFixed(1)} KB) →{' '}
                  <strong>
                    {shrunk.width}×{shrunk.height} px
                  </strong>{' '}
                  ({(shrunk.base64Bytes / 1024).toFixed(1)} KB Base64 / {firestorePct}% of 1 MiB)
                </div>
                <img className="preview-img" src={shrunk.dataUrl} alt="Shrunk upload preview" />

                {firebase?.db && sessionUid && (
                  <button
                    type="button"
                    className="btn"
                    onClick={handleSaveShrunkImage}
                    disabled={dbBusy}
                  >
                    {t.saveImageBtn}
                  </button>
                )}
              </div>
            )}

            {readBackImage && (
              <div style={{ marginTop: 10 }}>
                <strong>{t.readBackImgTitle}</strong>
                <img className="preview-img" src={readBackImage} alt="Firestore read-back" />
              </div>
            )}
          </section>
        </div>

        <section className="card">
          <h2>{t.canvasHeading}</h2>
          <PreviewCanvas
            walkthroughLabel={t.previewWalkthroughLabel}
            recordLabel={t.recordBtn}
            recordingLabel={t.recordingBtn}
            downloadLabel={t.downloadVideo}
            unsupportedMessage={t.unsupportedRecord}
          />
        </section>
      </div>
    </main>
  );
}
