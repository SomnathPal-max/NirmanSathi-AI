import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PROJECT_LIMITS,
  type DailyUsageCounter,
  type Lang,
  type PlanFileRecord,
  type ProjectLimits,
  type ProjectRecord
} from '../contract/types';
import { COPY } from './i18n';
import { initFirebaseFromServer, type FirebaseBundle } from './lib/firebase';
import {
  canCreateProject,
  classifyError,
  formatLimitOrErrorMessage,
  getUtcDateKey
} from './lib/limits';
import {
  computeProjectStorageSummary,
  deletePlanFile,
  listPlanFiles,
  savePlanFiles,
  updateProjectNotesAndLocation
} from './lib/planFiles';
import { preparePlanUploadPages } from './lib/pdfToImages';
import {
  createProject,
  listProjects,
  loadDailyCounter,
  loadSessionMeta,
  saveSessionMeta
} from './lib/projects';
import { startNoteDictation, supportsSpeechDictation } from './lib/speechNote';

const LOCAL_LANG_KEY = 'nirmansathi_lang';
const LOCAL_CONSENT_KEY = 'nirmansathi_consent';

function readStoredLang(): Lang {
  try {
    const val = localStorage.getItem(LOCAL_LANG_KEY);
    if (val === 'en' || val === 'hi' || val === 'bn') return val;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function readStoredConsent(): boolean {
  try {
    return localStorage.getItem(LOCAL_CONSENT_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(readStoredLang);
  const t = COPY[lang];

  const [consentAccepted, setConsentAccepted] = useState<boolean>(readStoredConsent);
  const [consentChecked, setConsentChecked] = useState<boolean>(readStoredConsent);

  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [geminiKeyConfigured, setGeminiKeyConfigured] = useState<boolean | null>(null);
  const [limits, setLimits] = useState<ProjectLimits>(DEFAULT_PROJECT_LIMITS);
  const [firebase, setFirebase] = useState<FirebaseBundle | null>(null);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [planFiles, setPlanFiles] = useState<PlanFileRecord[]>([]);
  const [localPreviewPages, setLocalPreviewPages] = useState<PlanFileRecord[]>([]);
  const [counter, setCounter] = useState<DailyUsageCounter>({
    sessionId: '',
    dateKey: getUtcDateKey(),
    planReadingsUsed: 0,
    findingWordsUsed: 0,
    voiceWalksUsed: 0,
    openMeteoLookupsByProject: {}
  });

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notesFeedback, setNotesFeedback] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dictating, setDictating] = useState(false);
  const stopDictationRef = useRef<(() => void) | null>(null);

  // New project form state
  const [title, setTitle] = useState('');
  const [city, setCity] = useState('Kolkata');
  const [uploadLocation, setUploadLocation] = useState('');
  const [plotSizeSqM, setPlotSizeSqM] = useState('');
  const [floors, setFloors] = useState('1');
  const [budgetInr, setBudgetInr] = useState('');
  const [familySize, setFamilySize] = useState('');
  const [builderNotes, setBuilderNotes] = useState('');

  // Active project editable notes & location
  const [activeLocationEdit, setActiveLocationEdit] = useState('');
  const [activeNotesEdit, setActiveNotesEdit] = useState('');

  const sessionUid = firebase?.sessionUser?.uid || null;
  const activeProject = projects.find((p) => p.projectId === selectedProjectId) || null;

  useEffect(() => {
    if (activeProject) {
      setActiveLocationEdit(activeProject.uploadLocation || '');
      setActiveNotesEdit(activeProject.builderNotes || '');
    }
  }, [activeProject]);

  const loadFilesForProject = useCallback(
    async (bundle: FirebaseBundle, projId: string | null) => {
      if (!bundle.configured || !bundle.db || !bundle.sessionUser || !projId) {
        setPlanFiles([]);
        return;
      }
      try {
        const files = await listPlanFiles(bundle.db, bundle.sessionUser.uid, projId);
        setPlanFiles(files);
      } catch (err) {
        setUploadError(formatLimitOrErrorMessage(classifyError(err), lang));
      }
    },
    [lang]
  );

  const refreshWorkspace = useCallback(
    async (bundle: FirebaseBundle) => {
      if (!bundle.configured || !bundle.db || !bundle.sessionUser) return;
      const uid = bundle.sessionUser.uid;
      try {
        const [meta, list, daily] = await Promise.all([
          loadSessionMeta(bundle.db, uid),
          listProjects(bundle.db, uid),
          loadDailyCounter(bundle.db, uid)
        ]);
        if (meta) {
          setLang(meta.language);
          if (meta.consentAccepted) {
            setConsentAccepted(true);
            setConsentChecked(true);
          }
        }
        setProjects(list);
        const chosenId = selectedProjectId && list.some((p) => p.projectId === selectedProjectId)
          ? selectedProjectId
          : list[0]?.projectId || null;
        setSelectedProjectId(chosenId);
        setCounter(daily);
        setBannerError(null);
        await loadFilesForProject(bundle, chosenId);
      } catch (err) {
        setBannerError(formatLimitOrErrorMessage(classifyError(err), lang));
      }
    },
    [lang, selectedProjectId, loadFilesForProject]
  );

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setServerOk(Boolean(d?.ok)))
      .catch(() => setServerOk(false));

    fetch('/api/gemini-status')
      .then((r) => r.json())
      .then((d) => setGeminiKeyConfigured(Boolean(d?.keyConfigured)))
      .catch(() => setGeminiKeyConfigured(false));

    fetch('/api/limits')
      .then((r) => r.json())
      .then((d) => {
        if (d?.limits) setLimits(d.limits);
      })
      .catch(() => {});

    initFirebaseFromServer()
      .then((bundle) => {
        setFirebase(bundle);
        return refreshWorkspace(bundle);
      })
      .catch(() => {
        setFirebase({
          configured: false,
          app: null,
          auth: null,
          db: null,
          projectId: null,
          sessionUser: null,
          authNotice: null
        });
      });
  }, []);

  const handleSelectProject = async (projId: string) => {
    setSelectedProjectId(projId);
    setUploadError(null);
    setNotesFeedback(null);
    if (firebase) {
      await loadFilesForProject(firebase, projId);
    }
  };

  const handleLanguageChange = async (nextLang: Lang) => {
    setLang(nextLang);
    try {
      localStorage.setItem(LOCAL_LANG_KEY, nextLang);
    } catch {
      // ignore
    }
    if (firebase?.db && sessionUid) {
      try {
        await saveSessionMeta(firebase.db, sessionUid, {
          language: nextLang,
          consentAccepted,
          consentAcceptedAt: consentAccepted ? new Date().toISOString() : null
        });
      } catch {
        // non-fatal preference sync
      }
    }
  };

  const handleAcceptConsent = async () => {
    if (!consentChecked) return;
    const now = new Date().toISOString();
    setConsentAccepted(true);
    try {
      localStorage.setItem(LOCAL_CONSENT_KEY, 'true');
    } catch {
      // ignore
    }
    if (firebase?.db && sessionUid) {
      try {
        await saveSessionMeta(firebase.db, sessionUid, {
          language: lang,
          consentAccepted: true,
          consentAcceptedAt: now
        });
      } catch (err) {
        setBannerError(formatLimitOrErrorMessage(classifyError(err), lang));
      }
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    if (!canCreateProject(projects.length, limits)) {
      setBannerError(formatLimitOrErrorMessage('project_cap', lang));
      return;
    }

    if (!title.trim()) {
      setBannerError(t.titleRequiredErr);
      return;
    }

    if (!firebase?.configured || !firebase.db || !sessionUid) {
      setBannerError(formatLimitOrErrorMessage('firebase_unconfigured', lang));
      return;
    }

    setBusy(true);
    try {
      const created = await createProject(
        firebase.db,
        sessionUid,
        {
          title,
          city,
          uploadLocation: uploadLocation || null,
          needs: {
            plotSizeSqM: plotSizeSqM ? Number(plotSizeSqM) : null,
            city: city || 'Kolkata',
            floors: Math.max(1, Number(floors) || 1),
            budgetInr: budgetInr ? Number(budgetInr) : null,
            familySize: familySize ? Number(familySize) : null
          },
          builderNotes,
          language: lang
        },
        projects.length
      );
      setProjects((prev) => [created, ...prev]);
      setSelectedProjectId(created.projectId);
      setPlanFiles([]);
      setTitle('');
      setUploadLocation('');
      setPlotSizeSqM('');
      setBudgetInr('');
      setFamilySize('');
      setBuilderNotes('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'PROJECT_CAP_REACHED') {
        setBannerError(formatLimitOrErrorMessage('project_cap', lang));
      } else {
        setBannerError(formatLimitOrErrorMessage(classifyError(err), lang));
      }
    } finally {
      setBusy(false);
    }
  };

  const shownFiles = firebase?.configured && activeProject ? planFiles : localPreviewPages;
  const remainingPageSlots = Math.max(0, limits.maxPlanPagesPerProject - shownFiles.length);
  const storageSummary = computeProjectStorageSummary(shownFiles, limits.maxPlanPagesPerProject);

  const handlePlanFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    if (remainingPageSlots <= 0) {
      setUploadError(t.pageCapReachedMsg);
      return;
    }

    setBusy(true);
    try {
      const prepared = await preparePlanUploadPages(file, {
        maxDim: 2000,
        remainingSlots: remainingPageSlots,
        onProgress: (page, total) => setUploadProgress(`${t.processingPage} ${page} / ${total}...`)
      });

      if (firebase?.configured && firebase.db && sessionUid && activeProject) {
        const saved = await savePlanFiles(
          firebase.db,
          sessionUid,
          activeProject.projectId,
          prepared,
          planFiles.length,
          limits.maxPlanPagesPerProject
        );
        setPlanFiles((prev) => [...prev, ...saved]);
      } else {
        const startNum = localPreviewPages.length;
        const previewRecords: PlanFileRecord[] = prepared.map((p, idx) => ({
          fileId: `local_${startNum + idx + 1}_${Date.now()}`,
          projectId: activeProject?.projectId || 'local-preview',
          pageNumber: startNum + idx + 1,
          mimeType: p.mimeType,
          originalBytes: p.originalBytes,
          shrunkBytes: p.shrunkBytes,
          widthPx: p.widthPx,
          heightPx: p.heightPx,
          dataUrl: p.dataUrl,
          uploadedAt: new Date().toISOString()
        }));
        setLocalPreviewPages((prev) => [...prev, ...previewRecords]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('PDF_TOO_MANY_PAGES') || msg.startsWith('PAGE_LIMIT_EXCEEDED')) {
        setUploadError(t.tooManyPagesErr);
      } else {
        setUploadError(msg || formatLimitOrErrorMessage(classifyError(err), lang));
      }
    } finally {
      setUploadProgress(null);
      setBusy(false);
    }
  };

  const handleDeletePage = async (fileId: string) => {
    setUploadError(null);
    if (firebase?.configured && firebase.db && sessionUid && activeProject) {
      try {
        await deletePlanFile(firebase.db, sessionUid, activeProject.projectId, fileId);
        setPlanFiles((prev) => prev.filter((f) => f.fileId !== fileId));
      } catch (err) {
        setUploadError(formatLimitOrErrorMessage(classifyError(err), lang));
      }
    } else {
      setLocalPreviewPages((prev) => prev.filter((f) => f.fileId !== fileId));
    }
  };

  const handleSaveNotesAndLocation = async () => {
    setNotesFeedback(null);
    setUploadError(null);
    if (!firebase?.configured || !firebase.db || !sessionUid || !activeProject) {
      setUploadError(formatLimitOrErrorMessage('firebase_unconfigured', lang));
      return;
    }
    setBusy(true);
    try {
      await updateProjectNotesAndLocation(firebase.db, sessionUid, activeProject.projectId, {
        uploadLocation: activeLocationEdit || null,
        builderNotes: activeNotesEdit
      });
      setProjects((prev) =>
        prev.map((p) =>
          p.projectId === activeProject.projectId
            ? {
                ...p,
                uploadLocation: activeLocationEdit.trim() || null,
                builderNotes: activeNotesEdit.trim()
              }
            : p
        )
      );
      setNotesFeedback(t.notesSavedMsg);
    } catch (err) {
      setUploadError(formatLimitOrErrorMessage(classifyError(err), lang));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDictation = () => {
    if (dictating) {
      stopDictationRef.current?.();
      stopDictationRef.current = null;
      setDictating(false);
      return;
    }
    setUploadError(null);
    setDictating(true);
    stopDictationRef.current = startNoteDictation(
      lang,
      (transcript) => {
        setActiveNotesEdit((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
      },
      (err) => setUploadError(err),
      () => {
        stopDictationRef.current = null;
        setDictating(false);
      }
    );
  };

  const projectLimitReached = !canCreateProject(projects.length, limits);

  return (
    <main className="laptop-shell">
      <header className="top-bar">
        <div>
          <h1 className="brand">{t.title}</h1>
          <div className="muted">{t.tagline}</div>
        </div>
        <div className="top-controls">
          {consentAccepted && (
            <button
              type="button"
              className="btn-link"
              onClick={() => setConsentAccepted(false)}
              data-testid="review-consent-btn"
            >
              {t.reviewNoticeLink}
            </button>
          )}
          <div className="lang-group" role="group" aria-label="Language">
            {(['en', 'hi', 'bn'] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                className={`lang-btn ${lang === code ? 'active' : ''}`}
                onClick={() => handleLanguageChange(code)}
              >
                {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="card safety-banner" data-testid="safety-banner">
        <strong>{t.safetyLine}</strong>
      </section>

      {!consentAccepted ? (
        <section className="card consent-card" data-testid="consent-gate">
          <h2>{t.consentHeading}</h2>
          <ul className="consent-list">
            {t.consentPoints.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              data-testid="consent-checkbox"
            />
            <span>{t.consentCheckbox}</span>
          </label>
          <button
            type="button"
            className="btn"
            disabled={!consentChecked}
            onClick={handleAcceptConsent}
            data-testid="consent-continue-btn"
          >
            {t.consentContinueBtn}
          </button>
        </section>
      ) : (
        <div className="workspace-grid" data-testid="main-workspace">
          <div className="stack-col">
            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0 }}>
                  {t.projectsHeading} ({projects.length}/{limits.maxProjects})
                </h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-inline"
                  onClick={() => firebase && refreshWorkspace(firebase)}
                  disabled={!firebase?.configured}
                >
                  {t.refreshBtn}
                </button>
              </div>

              {!firebase?.configured && (
                <div className="info-box" data-testid="firebase-unconfigured-notice">
                  {formatLimitOrErrorMessage('firebase_unconfigured', lang)}
                </div>
              )}

              {firebase?.authNotice && <div className="error-box">{firebase.authNotice}</div>}
              {bannerError && (
                <div className="error-box" data-testid="limit-or-error-banner">
                  {bannerError}
                </div>
              )}

              <div className="project-list" style={{ marginTop: 12 }}>
                {projects.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>
                    {t.noProjectsYet}
                  </p>
                ) : (
                  projects.map((proj) => (
                    <button
                      key={proj.projectId}
                      type="button"
                      className={`project-item ${proj.projectId === selectedProjectId ? 'selected' : ''}`}
                      onClick={() => handleSelectProject(proj.projectId)}
                    >
                      <div style={{ fontWeight: 700 }}>{proj.title}</div>
                      <div className="muted">
                        {proj.uploadLocation ? `${proj.uploadLocation}, ` : ''}
                        {proj.city} • {proj.needs.floors} {t.unitFloors}
                        {proj.needs.plotSizeSqM ? ` • ${proj.needs.plotSizeSqM} ${t.unitSqM}` : ''}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="card">
              <h2>{t.newProjectHeading}</h2>
              {projectLimitReached && (
                <div className="error-box" data-testid="project-cap-banner">
                  {formatLimitOrErrorMessage('project_cap', lang)}
                </div>
              )}
              <form onSubmit={handleCreateProject}>
                <label className="field-label">
                  {t.projectTitleLabel}
                  <input
                    type="text"
                    className="input-text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.projectTitlePlaceholder}
                    maxLength={120}
                    disabled={projectLimitReached}
                  />
                </label>

                <div className="field-grid">
                  <label className="field-label">
                    {t.cityLabel}
                    <input
                      type="text"
                      className="input-text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      maxLength={80}
                      disabled={projectLimitReached}
                    />
                  </label>
                  <label className="field-label">
                    {t.uploadLocationLabel}
                    <input
                      type="text"
                      className="input-text"
                      value={uploadLocation}
                      onChange={(e) => setUploadLocation(e.target.value)}
                      placeholder={t.uploadLocationPlaceholder}
                      maxLength={120}
                      disabled={projectLimitReached}
                    />
                  </label>
                </div>

                <div className="field-grid">
                  <label className="field-label">
                    {t.plotSizeLabel}
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      className="input-text"
                      value={plotSizeSqM}
                      onChange={(e) => setPlotSizeSqM(e.target.value)}
                      disabled={projectLimitReached}
                    />
                  </label>
                  <label className="field-label">
                    {t.floorsLabel}
                    <input
                      type="number"
                      min="1"
                      max="50"
                      className="input-text"
                      value={floors}
                      onChange={(e) => setFloors(e.target.value)}
                      disabled={projectLimitReached}
                    />
                  </label>
                </div>

                <div className="field-grid">
                  <label className="field-label">
                    {t.budgetLabel}
                    <input
                      type="number"
                      min="0"
                      className="input-text"
                      value={budgetInr}
                      onChange={(e) => setBudgetInr(e.target.value)}
                      disabled={projectLimitReached}
                    />
                  </label>
                  <label className="field-label">
                    {t.familySizeLabel}
                    <input
                      type="number"
                      min="1"
                      max="50"
                      className="input-text"
                      value={familySize}
                      onChange={(e) => setFamilySize(e.target.value)}
                      disabled={projectLimitReached}
                    />
                  </label>
                </div>

                <label className="field-label">
                  {t.builderNotesLabel}
                  <textarea
                    className="textarea-text"
                    value={builderNotes}
                    onChange={(e) => setBuilderNotes(e.target.value)}
                    placeholder={t.builderNotesPlaceholder}
                    maxLength={2000}
                    disabled={projectLimitReached}
                  />
                </label>

                <button
                  type="submit"
                  className="btn"
                  disabled={busy || projectLimitReached}
                  data-testid="create-project-btn"
                >
                  {busy ? t.creatingBtn : t.createProjectBtn}
                </button>
              </form>
            </section>
          </div>

          <div className="stack-col">
            <section className="card">
              <h2>{t.uploadHeading}</h2>
              {!activeProject && (
                <p className="muted" style={{ marginTop: 0 }}>
                  {t.noActiveProject}
                </p>
              )}

              {!firebase?.configured && (
                <div className="warning-box" data-testid="local-preview-warning">
                  {t.localPreviewWarning}
                </div>
              )}

              <label className="field-label">
                {t.uploadPrompt}
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handlePlanFileUpload}
                  disabled={busy || remainingPageSlots <= 0 || (Boolean(firebase?.configured) && !activeProject)}
                  data-testid="plan-upload-input"
                  style={{ display: 'block', marginTop: 8, width: '100%' }}
                />
              </label>
              <p className="muted" style={{ margin: '6px 0 0' }}>
                {t.uploadHelp}
              </p>

              {uploadProgress && (
                <div className="info-box" data-testid="upload-progress">
                  {uploadProgress}
                </div>
              )}
              {uploadError && (
                <div className="error-box" data-testid="upload-error">
                  {uploadError}
                </div>
              )}

              <div className="field-grid" style={{ marginTop: 12 }}>
                <label className="field-label" style={{ marginTop: 0 }}>
                  {t.uploadLocationLabel}
                  <input
                    type="text"
                    className="input-text"
                    value={activeLocationEdit}
                    onChange={(e) => setActiveLocationEdit(e.target.value)}
                    placeholder={t.uploadLocationPlaceholder}
                    maxLength={120}
                  />
                </label>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  {supportsSpeechDictation() && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-inline"
                      onClick={handleToggleDictation}
                    >
                      {dictating ? t.stopSpeakBtn : t.speakNoteBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-inline"
                    onClick={handleSaveNotesAndLocation}
                    disabled={busy || !activeProject}
                    data-testid="save-notes-btn"
                  >
                    {t.saveNotesBtn}
                  </button>
                </div>
              </div>

              <label className="field-label">
                {t.builderNotesLabel}
                <textarea
                  className="textarea-text"
                  value={activeNotesEdit}
                  onChange={(e) => setActiveNotesEdit(e.target.value)}
                  placeholder={t.builderNotesPlaceholder}
                  maxLength={2000}
                />
              </label>

              {notesFeedback && <div className="success-box">{notesFeedback}</div>}

              <div style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>
                    {t.savedPagesHeading} ({storageSummary.pageCount}/{storageSummary.maxPages})
                  </strong>
                  <span className="muted" data-testid="storage-summary">
                    {t.storageUsedLabel}: {(storageSummary.totalShrunkBytes / 1024).toFixed(1)} KB (
                    {storageSummary.percentOfTotalFreeDb}% of 1 GiB)
                  </span>
                </div>

                {shownFiles.length === 0 ? (
                  <p className="muted">{t.noPagesYet}</p>
                ) : (
                  <div className="pages-grid" data-testid="uploaded-pages-grid">
                    {shownFiles.map((file) => (
                      <div key={file.fileId} className="page-card" data-testid="uploaded-page-card">
                        <img
                          className="page-thumb"
                          src={file.dataUrl}
                          alt={`Plan page ${file.pageNumber}`}
                        />
                        <div style={{ marginTop: 8, fontWeight: 600 }}>
                          Page {file.pageNumber} ({file.widthPx}×{file.heightPx} px)
                        </div>
                        <div className="muted">
                          {(file.shrunkBytes / 1024).toFixed(1)} KB Base64 (from{' '}
                          {(file.originalBytes / 1024).toFixed(1)} KB)
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-inline"
                          style={{ marginTop: 8, width: '100%' }}
                          onClick={() => handleDeletePage(file.fileId)}
                        >
                          {t.deletePageBtn}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="info-box">{t.nextStepNote}</div>
            </section>

            <section className="card">
              <h2>{t.statusHeading}</h2>
              <div className="status-row">
                <span>{t.serverStatus}</span>
                <span className={`badge ${serverOk ? 'badge-ok' : 'badge-warn'}`}>
                  {serverOk ? t.ready : t.notSet}
                </span>
              </div>
              <div className="status-row">
                <span>{t.firebaseStatus}</span>
                <span className={`badge ${firebase?.configured ? 'badge-ok' : 'badge-warn'}`}>
                  {firebase?.configured ? `${t.ready} (${firebase.projectId})` : t.notSet}
                </span>
              </div>
              <div className="status-row">
                <span>{t.geminiKeyStatus}</span>
                <span className={`badge ${geminiKeyConfigured ? 'badge-ok' : 'badge-warn'}`}>
                  {geminiKeyConfigured ? t.ready : t.notSet}
                </span>
              </div>

              <h3 style={{ fontSize: '1rem', margin: '14px 0 6px' }}>{t.allowanceHeading}</h3>
              <div className="status-row">
                <span>{t.projectsUsedLabel}</span>
                <strong>
                  {projects.length} / {limits.maxProjects}
                </strong>
              </div>
              <div className="status-row">
                <span>{t.planReadingsTodayLabel}</span>
                <strong>
                  {counter.planReadingsUsed} / {limits.maxPlanReadingsPerDay}
                </strong>
              </div>
              <div className="status-row">
                <span>{t.voiceWalksTodayLabel}</span>
                <strong>
                  {counter.voiceWalksUsed} / {limits.maxVoiceWalksPerDay}
                </strong>
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
