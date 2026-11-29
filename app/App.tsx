import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PROJECT_LIMITS,
  type AirQualityHint,
  type DailyUsageCounter,
  type Finding,
  type FixProposal,
  type Lang,
  type PlanData,
  type PlanFileRecord,
  type PlanVersion,
  type ProjectLimits,
  type ProjectRecord,
  type SharePacket,
  type SitePhotoRecord,
  type SitePhotoSlot,
  type SiteStudy
} from '../contract/types';
import {
  applyFixProposalToPlanData,
  buildSiteHintsList,
  detectPlanRegressions,
  formatFindingsWithTemplate,
  runDeterministicRuleChecks
} from '../rule-engine';
import { loadKnowledgeSetInBrowser } from '../rule-engine/knowledgeBrowser';
import { FixesPanel } from './components/FixesPanel';
import { HouseViewer3D } from '../viewer-3d/HouseViewer3D';
import { PlanConfirmPanel } from './components/PlanConfirmPanel';
import { RuleCheckPanel } from './components/RuleCheckPanel';
import { ShareAndDeletePanel } from './components/ShareAndDeletePanel';
import { SharePacketView } from './components/SharePacketView';
import { SiteStudyPanel } from './components/SiteStudyPanel';
import { COPY } from './i18n';
import { listFixDecisions, saveFixDecision } from './lib/fixVersionsStore';
import { requestFriendlyFindings } from './lib/findingsClient';
import { listFindingsForVersion, saveFindingsForVersion } from './lib/findingsStore';
import { shrinkImageFile } from './lib/imageShrink';
import { initFirebaseFromServer, type FirebaseBundle } from './lib/firebase';
import {
  canConsumeDailyStep,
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
import { requestPlanReading, type PlanReaderModelChoice } from './lib/planReaderClient';
import {
  buildConfirmedPlanVersion,
  createBlankManualPlanData,
  listPlanVersions,
  saveConfirmedPlanVersion
} from './lib/planVersions';
import {
  createProject,
  incrementDailyCounter,
  listProjects,
  loadDailyCounter,
  loadSessionMeta,
  saveSessionMeta
} from './lib/projects';
import {
  canFetchOpenMeteoToday,
  createEmptySiteStudy,
  deleteSitePhoto,
  listSitePhotos,
  loadSiteStudy,
  recordOpenMeteoLookup,
  saveSitePhoto,
  saveSiteStudy
} from './lib/siteStudyStore';
import {
  buildSharePacketSnapshot,
  createSharePacket,
  deleteAllOwnerDataBatched,
  generateShareToken,
  listSharesForSessionProject,
  setSharePacketActive
} from './lib/shareAndDeleteStore';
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

function parseShareTokenFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/share\/([A-Za-z0-9_-]{8,128})\/?$/);
  return match ? match[1] : null;
}

export default function App() {
  const shareToken = parseShareTokenFromPath();
  if (shareToken) {
    return <SharePacketView token={shareToken} initialLang={readStoredLang()} />;
  }
  return <OwnerWorkspaceApp />;
}

function OwnerWorkspaceApp() {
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

  // Step 4 plan reading & confirmation state
  const [selectedModel, setSelectedModel] = useState<PlanReaderModelChoice>('gemini-3.8-flash');
  const [readingBusy, setReadingBusy] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [draftPlan, setDraftPlan] = useState<PlanData | null>(null);
  const [draftConfirmed, setDraftConfirmed] = useState(false);
  const [versions, setVersions] = useState<PlanVersion[]>([]);
  const [persistedFindings, setPersistedFindings] = useState<Finding[]>([]);
  const [phrasingBusy, setPhrasingBusy] = useState(false);
  const [findingsNoticeKind, setFindingsNoticeKind] = useState<'template' | 'ai' | 'limit_template'>(
    'template'
  );
  const [findingsAiUsed, setFindingsAiUsed] = useState(false);

  // Step 7 site study state
  const [siteStudy, setSiteStudy] = useState<SiteStudy>(() =>
    createEmptySiteStudy('local_preview')
  );
  const [sitePhotos, setSitePhotos] = useState<SitePhotoRecord[]>([]);
  const [siteStudyBusySave, setSiteStudyBusySave] = useState(false);
  const [siteStudySaveStatus, setSiteStudySaveStatus] = useState<string | null>(null);

  // Step 9 fix proposals, decisions & regression state
  const [rejectedProposalIds, setRejectedProposalIds] = useState<string[]>([]);
  const [acceptedProposalIds, setAcceptedProposalIds] = useState<string[]>([]);
  const [fixBusy, setFixBusy] = useState(false);
  const [lastRerunBanner, setLastRerunBanner] = useState<string | null>(null);
  const [fixRegressions, setFixRegressions] = useState<Finding[]>([]);

  // Step 11 share packet & batched delete-my-data state
  const [localSessionId] = useState<string>(
    () => `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [activeSharePacket, setActiveSharePacket] = useState<SharePacket | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteProgressMsg, setDeleteProgressMsg] = useState<string | null>(null);
  const [deleteDoneMsg, setDeleteDoneMsg] = useState<string | null>(null);

  // Guided multi-step workspace & clean UI states
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showOptionalProjectDetails, setShowOptionalProjectDetails] = useState(false);
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);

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
        setVersions([]);
        setPersistedFindings([]);
        setSitePhotos([]);
        setSiteStudy(createEmptySiteStudy(projId || 'local_preview'));
        setSiteStudySaveStatus(null);
        setRejectedProposalIds([]);
        setAcceptedProposalIds([]);
        setLastRerunBanner(null);
        setFixRegressions([]);
        setActiveSharePacket(null);
        return;
      }
      try {
        const [files, vers, loadedStudy, loadedPhotos, decisions, shares] = await Promise.all([
          listPlanFiles(bundle.db, bundle.sessionUser.uid, projId),
          listPlanVersions(bundle.db, bundle.sessionUser.uid, projId),
          loadSiteStudy(bundle.db, bundle.sessionUser.uid, projId),
          listSitePhotos(bundle.db, bundle.sessionUser.uid, projId),
          listFixDecisions(bundle.db, bundle.sessionUser.uid, projId),
          listSharesForSessionProject(bundle.db, bundle.sessionUser.uid, projId)
        ]);
        const latestShare =
          [...shares].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
        setActiveSharePacket(latestShare);
        setRejectedProposalIds(decisions.filter((d) => d.status === 'rejected').map((d) => d.proposalId));
        setAcceptedProposalIds(decisions.filter((d) => d.status === 'accepted').map((d) => d.proposalId));
        setLastRerunBanner(null);
        setFixRegressions([]);
        setSitePhotos(loadedPhotos);
        const mergedStudy = loadedStudy || createEmptySiteStudy(projId);
        setSiteStudy({
          ...mergedStudy,
          photos: loadedPhotos.length > 0 ? loadedPhotos : mergedStudy.photos
        });
        setSiteStudySaveStatus(null);
        setPlanFiles(files);
        setVersions(vers);
        if (vers.length > 0) {
          setDraftPlan(vers[0].planData);
          setDraftConfirmed(true);
          const loadedFindings = await listFindingsForVersion(
            bundle.db,
            bundle.sessionUser.uid,
            projId,
            vers[0].versionId
          );
          setPersistedFindings(loadedFindings);
        } else {
          setDraftPlan(null);
          setDraftConfirmed(false);
          setPersistedFindings([]);
        }
        setFindingsNoticeKind('template');
        setFindingsAiUsed(false);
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
      .then((d) =>
        setGeminiKeyConfigured(Boolean(d?.keyConfigured || d?.claudeConfigured || d?.ollamaConfigured))
      )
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
      setVersions([]);
      setDraftPlan(null);
      setDraftConfirmed(false);
      setReadError(null);
      setConfirmError(null);
      setTitle('');
      setUploadLocation('');
      setPlotSizeSqM('');
      setBudgetInr('');
      setFamilySize('');
      setBuilderNotes('');
      setShowNewProjectForm(false);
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

  const handleReadPlan = async () => {
    setReadError(null);
    setConfirmError(null);
    if (!canConsumeDailyStep(counter, 'plan_reading', limits)) {
      setReadError(formatLimitOrErrorMessage('owner_daily_limit', lang));
      return;
    }
    if (shownFiles.length === 0) return;

    setReadingBusy(true);
    try {
      const result = await requestPlanReading({
        pages: shownFiles,
        city: activeProject?.city || city,
        uploadLocation: activeLocationEdit || activeProject?.uploadLocation || null,
        builderNotes: activeNotesEdit || builderNotes,
        floorsExpected: activeProject?.needs.floors || (Number(floors) || 1),
        plotSizeSqMExpected: activeProject?.needs.plotSizeSqM ?? (plotSizeSqM ? Number(plotSizeSqM) : null),
        model: selectedModel
      });

      setDraftPlan(result.planData);
      setDraftConfirmed(false);

      if (firebase?.configured && firebase.db && sessionUid) {
        try {
          const nextCounter = await incrementDailyCounter(firebase.db, sessionUid, 'plan_reading');
          setCounter(nextCounter);
        } catch {
          setCounter((prev) => ({ ...prev, planReadingsUsed: prev.planReadingsUsed + 1 }));
        }
      } else {
        setCounter((prev) => ({ ...prev, planReadingsUsed: prev.planReadingsUsed + 1 }));
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'GEMINI_DAILY') {
        setReadError(formatLimitOrErrorMessage('gemini_daily', lang));
      } else if (code === 'GEMINI_BUSY') {
        setReadError(formatLimitOrErrorMessage('gemini_busy', lang));
      } else if (code === 'JOB_NOT_FOUND') {
        setReadError(formatLimitOrErrorMessage('server_restarted', lang));
      } else {
        const classified = classifyError(err);
        if (classified !== 'unknown') {
          setReadError(formatLimitOrErrorMessage(classified, lang));
        } else if (err instanceof Error && err.message) {
          setReadError(err.message);
        } else {
          setReadError(formatLimitOrErrorMessage('unknown', lang));
        }
      }
    } finally {
      setReadingBusy(false);
    }
  };

  const handleChangeDraft = (next: PlanData) => {
    setDraftPlan(next);
    setDraftConfirmed(false);
    setConfirmError(null);
  };

  const handleStartManualDraft = () => {
    const areaTxt =
      [activeLocationEdit || activeProject?.uploadLocation, activeProject?.city || city]
        .filter(Boolean)
        .join(', ') || null;
    setReadError(null);
    setConfirmError(null);
    setDraftPlan(createBlankManualPlanData(areaTxt));
    setDraftConfirmed(false);
  };

  const handleConfirmPlan = async () => {
    if (!draftPlan) return;
    setConfirmError(null);
    setConfirmBusy(true);
    try {
      const parentVersionId = versions[0]?.versionId || null;
      const reason =
        versions.length === 0
          ? 'Initial owner confirmation of plan measurements'
          : `Owner confirmed updated measurements (v${versions.length + 1})`;

      if (firebase?.configured && firebase.db && sessionUid && activeProject) {
        const saved = await saveConfirmedPlanVersion(
          firebase.db,
          sessionUid,
          activeProject.projectId,
          {
            planData: draftPlan,
            parentVersionId,
            existingVersionCount: versions.length,
            reason
          }
        );
        const areaStr = activeLocationEdit || activeProject.uploadLocation || activeProject.city || city;
        const summary = runDeterministicRuleChecks(saved, loadKnowledgeSetInBrowser(areaStr), {
          locationLabel: areaStr
        });
        const initialFindings = formatFindingsWithTemplate(summary.findings, lang);
        const savedFindings = await saveFindingsForVersion(
          firebase.db,
          sessionUid,
          activeProject.projectId,
          saved.versionId,
          initialFindings
        );
        setPersistedFindings(savedFindings);
        setFindingsAiUsed(false);
        setFindingsNoticeKind('template');
        setVersions((prev) => [saved, ...prev]);
        setProjects((prev) =>
          prev.map((p) =>
            p.projectId === activeProject.projectId
              ? { ...p, currentVersionId: saved.versionId, updatedAt: saved.createdAt }
              : p
          )
        );
      } else {
        const localVer = buildConfirmedPlanVersion({
          planData: draftPlan,
          parentVersionId,
          existingVersionCount: versions.length,
          reason
        });
        const areaStr = activeLocationEdit || city;
        const summary = runDeterministicRuleChecks(localVer, loadKnowledgeSetInBrowser(areaStr), {
          locationLabel: areaStr
        });
        setPersistedFindings(formatFindingsWithTemplate(summary.findings, lang));
        setFindingsAiUsed(false);
        setFindingsNoticeKind('template');
        setVersions((prev) => [localVer, ...prev]);
      }
      setDraftConfirmed(true);
      setActiveStep(3);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('INVALID_PLAN_DATA:')) {
        setConfirmError(msg.slice('INVALID_PLAN_DATA:'.length));
      } else {
        setConfirmError(formatLimitOrErrorMessage(classifyError(err), lang));
      }
    } finally {
      setConfirmBusy(false);
    }
  };

  const handlePolishFindings = async (baseFindings: Finding[]) => {
    if (!canConsumeDailyStep(counter, 'finding_words', limits)) {
      setPersistedFindings(formatFindingsWithTemplate(baseFindings, lang));
      setFindingsAiUsed(false);
      setFindingsNoticeKind('limit_template');
      return;
    }

    setPhrasingBusy(true);
    try {
      const res = await requestFriendlyFindings(baseFindings, lang);
      const currentVer = versions[0];

      if (firebase?.configured && firebase.db && sessionUid && activeProject && currentVer) {
        await saveFindingsForVersion(
          firebase.db,
          sessionUid,
          activeProject.projectId,
          currentVer.versionId,
          res.findings
        );
        if (!res.usedFallback) {
          try {
            const nextCounter = await incrementDailyCounter(firebase.db, sessionUid, 'finding_words');
            setCounter(nextCounter);
          } catch {
            setCounter((prev) => ({ ...prev, findingWordsUsed: prev.findingWordsUsed + 1 }));
          }
        }
      } else if (!res.usedFallback) {
        setCounter((prev) => ({ ...prev, findingWordsUsed: prev.findingWordsUsed + 1 }));
      }

      setPersistedFindings(res.findings);
      setFindingsAiUsed(!res.usedFallback);
      setFindingsNoticeKind(res.usedFallback ? 'template' : 'ai');
    } finally {
      setPhrasingBusy(false);
    }
  };

  const handleAddSitePhoto = async (slot: SitePhotoSlot, file: File) => {
    const pid = activeProject?.projectId || 'local_preview';
    if (sitePhotos.length >= limits.maxPhotosPerProject) {
      throw new Error(`Maximum ${limits.maxPhotosPerProject} site photos per project.`);
    }
    const shrunk = await shrinkImageFile(file, 1024);
    let record: SitePhotoRecord;
    if (firebase?.configured && firebase.db && sessionUid && activeProject) {
      record = await saveSitePhoto(
        firebase.db,
        sessionUid,
        pid,
        { slot, dataUrl: shrunk.dataUrl, bytes: shrunk.base64Bytes },
        sitePhotos.length,
        limits.maxPhotosPerProject
      );
    } else {
      record = {
        photoId: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        slot,
        dataUrl: shrunk.dataUrl,
        bytes: shrunk.base64Bytes,
        capturedAt: new Date().toISOString()
      };
    }
    const nextPhotos = [...sitePhotos, record];
    setSitePhotos(nextPhotos);
    setSiteStudy((prev) => ({ ...prev, projectId: pid, photos: nextPhotos }));
    setSiteStudySaveStatus(null);
  };

  const handleRemoveSitePhoto = async (photoId: string) => {
    const pid = activeProject?.projectId || 'local_preview';
    if (firebase?.configured && firebase.db && sessionUid && activeProject) {
      await deleteSitePhoto(firebase.db, sessionUid, pid, photoId);
    }
    const nextPhotos = sitePhotos.filter((p) => p.photoId !== photoId);
    setSitePhotos(nextPhotos);
    setSiteStudy((prev) => ({ ...prev, projectId: pid, photos: nextPhotos }));
    setSiteStudySaveStatus(null);
  };

  const handleRecordAirLookup = async (airHint: AirQualityHint, nextStudy: SiteStudy) => {
    const pid = activeProject?.projectId || 'local_preview';
    const updated: SiteStudy = { ...nextStudy, projectId: pid, airHint };
    setSiteStudy(updated);

    if (firebase?.configured && firebase.db && sessionUid && activeProject) {
      try {
        const nextCounter = await recordOpenMeteoLookup(firebase.db, sessionUid, pid);
        setCounter(nextCounter);
        await saveSiteStudy(firebase.db, sessionUid, pid, updated);
      } catch {
        setCounter((prev) => ({
          ...prev,
          openMeteoLookupsByProject: {
            ...prev.openMeteoLookupsByProject,
            [pid]: (prev.openMeteoLookupsByProject[pid] || 0) + 1
          }
        }));
      }
    } else {
      setCounter((prev) => ({
        ...prev,
        openMeteoLookupsByProject: {
          ...prev.openMeteoLookupsByProject,
          [pid]: (prev.openMeteoLookupsByProject[pid] || 0) + 1
        }
      }));
    }
  };

  const handleSaveSiteStudy = async (studyToSave: SiteStudy) => {
    const pid = activeProject?.projectId || studyToSave.projectId || 'local_preview';
    setSiteStudyBusySave(true);
    setSiteStudySaveStatus(null);
    try {
      const enriched: SiteStudy = {
        ...studyToSave,
        projectId: pid,
        updatedAt: new Date().toISOString()
      };
      if (firebase?.configured && firebase.db && sessionUid && activeProject) {
        const saved = await saveSiteStudy(firebase.db, sessionUid, pid, enriched);
        setSiteStudy({
          ...saved,
          photos: sitePhotos.length > 0 ? sitePhotos : enriched.photos
        });
      } else {
        setSiteStudy(enriched);
      }
      setSiteStudySaveStatus(t.siteStudySavedMsg);
    } finally {
      setSiteStudyBusySave(false);
    }
  };

  const handleConsumeVoiceWalk = async () => {
    if (firebase?.configured && firebase.db && sessionUid) {
      try {
        const nextCounter = await incrementDailyCounter(firebase.db, sessionUid, 'voice_walk');
        setCounter(nextCounter);
        return;
      } catch {
        // Fallback to local counter increment below
      }
    }
    setCounter((prev) => ({ ...prev, voiceWalksUsed: prev.voiceWalksUsed + 1 }));
  };

  const applyNewVersionAndRerunChecks = async (params: {
    nextPlanData: PlanData;
    reason: string;
    source: 'accepted_fix' | 'undo_revert';
    previousVer: PlanVersion;
  }) => {
    const areaStr = activeLocationEdit || activeProject?.uploadLocation || activeProject?.city || city;
    const knowledge = loadKnowledgeSetInBrowser(areaStr);
    const checkOpts = {
      locationLabel: siteStudy?.location?.placeName || areaStr,
      lat: siteStudy?.location?.lat,
      lng: siteStudy?.location?.lng
    };
    const prevSummary = runDeterministicRuleChecks(params.previousVer, knowledge, checkOpts);

    let savedVer: PlanVersion;
    if (firebase?.configured && firebase.db && sessionUid && activeProject) {
      savedVer = await saveConfirmedPlanVersion(
        firebase.db,
        sessionUid,
        activeProject.projectId,
        {
          planData: params.nextPlanData,
          parentVersionId: params.previousVer.versionId,
          existingVersionCount: versions.length,
          reason: params.reason,
          source: params.source
        }
      );
      const nextSummary = runDeterministicRuleChecks(savedVer, knowledge, checkOpts);
      const templated = formatFindingsWithTemplate(nextSummary.findings, lang);
      const storedFindings = await saveFindingsForVersion(
        firebase.db,
        sessionUid,
        activeProject.projectId,
        savedVer.versionId,
        templated
      );
      setPersistedFindings(storedFindings);
      setFixRegressions(
        params.source === 'undo_revert' ? [] : detectPlanRegressions(prevSummary, nextSummary)
      );
      setProjects((prev) =>
        prev.map((p) =>
          p.projectId === activeProject.projectId
            ? { ...p, currentVersionId: savedVer.versionId, updatedAt: savedVer.createdAt }
            : p
        )
      );
    } else {
      savedVer = buildConfirmedPlanVersion({
        planData: params.nextPlanData,
        parentVersionId: params.previousVer.versionId,
        existingVersionCount: versions.length,
        reason: params.reason,
        source: params.source
      });
      const nextSummary = runDeterministicRuleChecks(savedVer, knowledge, checkOpts);
      setPersistedFindings(formatFindingsWithTemplate(nextSummary.findings, lang));
      setFixRegressions(
        params.source === 'undo_revert' ? [] : detectPlanRegressions(prevSummary, nextSummary)
      );
    }

    setVersions((prev) => [savedVer, ...prev]);
    setDraftPlan(params.nextPlanData);
    setDraftConfirmed(true);
    setFindingsNoticeKind('template');
    setFindingsAiUsed(false);
    setLastRerunBanner(`v${savedVer.versionNumber}: ${params.reason}`);
  };

  const handleAcceptProposal = async (proposal: FixProposal) => {
    const currentVer = versions[0];
    if (!currentVer || proposal.structuralAskEngineer || !proposal.change) return;
    setFixBusy(true);
    try {
      const nextPlanData = applyFixProposalToPlanData(currentVer.planData, proposal);
      await applyNewVersionAndRerunChecks({
        nextPlanData,
        reason: proposal.title,
        source: 'accepted_fix',
        previousVer: currentVer
      });
      setAcceptedProposalIds((prev) =>
        prev.includes(proposal.proposalId) ? prev : [...prev, proposal.proposalId]
      );
      if (firebase?.configured && firebase.db && sessionUid && activeProject) {
        await saveFixDecision(firebase.db, sessionUid, activeProject.projectId, {
          ...proposal,
          status: 'accepted'
        });
      }
    } finally {
      setFixBusy(false);
    }
  };

  const handleRejectProposal = async (proposal: FixProposal) => {
    setRejectedProposalIds((prev) =>
      prev.includes(proposal.proposalId) ? prev : [...prev, proposal.proposalId]
    );
    if (firebase?.configured && firebase.db && sessionUid && activeProject) {
      await saveFixDecision(firebase.db, sessionUid, activeProject.projectId, {
        ...proposal,
        status: 'rejected'
      });
    }
  };

  const handleUndoLastVersion = async () => {
    const currentVer = versions[0];
    if (!currentVer || versions.length < 2) return;
    const parentVer =
      versions.find((v) => v.versionId === currentVer.parentVersionId) || versions[1];
    setFixBusy(true);
    try {
      await applyNewVersionAndRerunChecks({
        nextPlanData: JSON.parse(JSON.stringify(parentVer.planData)),
        reason: `Undo v${currentVer.versionNumber} -> restored v${parentVer.versionNumber} measurements`,
        source: 'undo_revert',
        previousVer: currentVer
      });
    } finally {
      setFixBusy(false);
    }
  };

  const handleCreateShare = async () => {
    const currentVer = versions[0];
    if (!currentVer) return;
    setShareBusy(true);
    setDeleteDoneMsg(null);
    setBannerError(null);
    try {
      const areaStr = activeLocationEdit || activeProject?.uploadLocation || activeProject?.city || city;
      const knowledge = loadKnowledgeSetInBrowser(areaStr);
      const findingsForShare =
        persistedFindings.length > 0
          ? persistedFindings
          : formatFindingsWithTemplate(
              runDeterministicRuleChecks(currentVer, knowledge, {
                locationLabel: siteStudy?.location?.placeName || areaStr,
                lat: siteStudy?.location?.lat,
                lng: siteStudy?.location?.lng
              }).findings,
              lang
            );
      const snapshot = buildSharePacketSnapshot({
        projectTitle: activeProject?.title || title || 'My House Plan',
        latestVersion: currentVer,
        findings: findingsForShare,
        siteStudy,
        lang
      });

      if (firebase?.configured && firebase.db && sessionUid && activeProject) {
        const created = await createSharePacket(firebase.db, {
          projectId: activeProject.projectId,
          sessionId: sessionUid,
          snapshot
        });
        setActiveSharePacket(created);
      } else {
        const now = new Date().toISOString();
        const localPacket: SharePacket = {
          token: generateShareToken(),
          projectId: activeProject?.projectId || 'local_preview',
          sessionId: localSessionId,
          active: true,
          snapshot,
          createdAt: now,
          updatedAt: now
        };
        const res = await fetch('/api/local-shares', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(localPacket)
        });
        const data = await res.json();
        if (!res.ok || !data?.ok || !data?.packet) {
          throw new Error(data?.message || 'Share creation failed');
        }
        setActiveSharePacket(data.packet as SharePacket);
      }
    } catch (err) {
      setBannerError(formatLimitOrErrorMessage(classifyError(err), lang));
    } finally {
      setShareBusy(false);
    }
  };

  const handleToggleShareActive = async (active: boolean) => {
    if (!activeSharePacket) return;
    setShareBusy(true);
    setBannerError(null);
    try {
      if (firebase?.configured && firebase.db) {
        await setSharePacketActive(firebase.db, activeSharePacket.token, active);
        setActiveSharePacket({
          ...activeSharePacket,
          active,
          updatedAt: new Date().toISOString()
        });
      } else {
        const res = await fetch(
          `/api/local-shares/${encodeURIComponent(activeSharePacket.token)}/active`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ active })
          }
        );
        const data = await res.json();
        if (!res.ok || !data?.ok || !data?.packet) {
          throw new Error(data?.message || 'Unable to update sharing state');
        }
        setActiveSharePacket(data.packet as SharePacket);
      }
    } catch (err) {
      setBannerError(formatLimitOrErrorMessage(classifyError(err), lang));
    } finally {
      setShareBusy(false);
    }
  };

  const handleDeleteAllMyData = async () => {
    setDeleteBusy(true);
    setDeleteProgressMsg(null);
    setDeleteDoneMsg(null);
    setBannerError(null);
    try {
      let completed = true;
      if (firebase?.configured && firebase.db && firebase.sessionUser) {
        const res = await deleteAllOwnerDataBatched(
          firebase.db,
          firebase.auth,
          firebase.sessionUser,
          (deletedSoFar, total) => {
            setDeleteProgressMsg(`${deletedSoFar} / ${total}`);
          }
        );
        completed = res.completed;
      } else {
        const res = await fetch(
          `/api/local-shares/session/${encodeURIComponent(localSessionId)}`,
          { method: 'DELETE' }
        );
        if (!res.ok) {
          throw new Error('Local share deletion failed');
        }
      }

      if (!completed) {
        setDeleteDoneMsg(t.deletePartialMsg);
        return;
      }

      try {
        localStorage.removeItem(LOCAL_LANG_KEY);
        localStorage.removeItem(LOCAL_CONSENT_KEY);
      } catch {
        // ignore storage errors
      }
      setProjects([]);
      setSelectedProjectId(null);
      setPlanFiles([]);
      setLocalPreviewPages([]);
      setVersions([]);
      setPersistedFindings([]);
      setDraftPlan(null);
      setDraftConfirmed(false);
      setSitePhotos([]);
      setSiteStudy(createEmptySiteStudy('local_preview'));
      setSiteStudySaveStatus(null);
      setRejectedProposalIds([]);
      setAcceptedProposalIds([]);
      setLastRerunBanner(null);
      setFixRegressions([]);
      setActiveSharePacket(null);
      setCounter({
        sessionId: '',
        dateKey: getUtcDateKey(),
        planReadingsUsed: 0,
        findingWordsUsed: 0,
        voiceWalksUsed: 0,
        openMeteoLookupsByProject: {}
      });
      if (firebase?.configured) {
        setFirebase((prev) => (prev ? { ...prev, sessionUser: null } : prev));
      }
      setDeleteDoneMsg(t.deleteVerifiedMsg);
    } catch (err) {
      setBannerError(formatLimitOrErrorMessage(classifyError(err), lang));
    } finally {
      setDeleteBusy(false);
      setDeleteProgressMsg(null);
    }
  };

  const projectLimitReached = !canCreateProject(projects.length, limits);
  const hasConfirmedPlan = versions.length > 0;
  const shouldShowNewProjectForm = showNewProjectForm || projects.length === 0;

  return (
    <main className="laptop-shell">
      <header className="top-bar">
        <div className="brand-wrap">
          <span className="brand-mark" aria-hidden="true">
            NS
          </span>
          <div>
            <h1 className="brand">{t.title}</h1>
            <div className="brand-tagline">{t.tagline}</div>
          </div>
          {consentAccepted && activeProject && (
            <button
              type="button"
              className="project-pill"
              onClick={() => setActiveStep(1)}
              data-testid="active-project-pill"
            >
              <span>
                {t.activeProjectChipPrefix}: {activeProject.title}
              </span>
            </button>
          )}
        </div>

        <div className="top-controls">
          <button
            type="button"
            className="pill-btn"
            onClick={() => setShowStatusModal(true)}
            data-testid="open-status-modal-btn"
          >
            {t.statusLimitsBtn} ({counter.planReadingsUsed}/{limits.maxPlanReadingsPerDay})
          </button>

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

      {showStatusModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowStatusModal(false)}
          data-testid="status-limits-modal"
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t.statusHeading}</h2>
              <button
                type="button"
                className="btn btn-inline btn-secondary"
                onClick={() => setShowStatusModal(false)}
                data-testid="close-status-modal-btn"
              >
                {t.closeBtn}
              </button>
            </div>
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
              <span
                className={`badge ${geminiKeyConfigured ? 'badge-ok' : 'badge-warn'}`}
                data-testid="gemini-status-badge"
              >
                {geminiKeyConfigured ? t.ready : t.notSet}
              </span>
            </div>

            <h3 style={{ fontSize: '0.96rem', margin: '16px 0 6px' }}>{t.allowanceHeading}</h3>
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
          </div>
        </div>
      )}

      <section className="safety-banner" data-testid="safety-banner">
        <strong>{t.safetyLine}</strong>
      </section>

      {!consentAccepted ? (
        <section className="hero-landing">
          <div className="hero-card" data-testid="hero-how-it-works">
            <span className="hero-eyebrow">{t.heroEyebrow}</span>
            <h2 className="hero-title">{t.heroTitle}</h2>
            <p className="hero-subtitle">{t.heroSubtitle}</p>

            <h3 style={{ fontSize: '1.02rem', margin: '0 0 4px', color: '#0f172a' }}>
              {t.howItWorksHeading}
            </h3>
            <div className="how-grid">
              {t.howItWorksSteps.map((stepLine, idx) => {
                const [stepTitle, ...rest] = stepLine.split(' — ');
                const stepDesc = rest.join(' — ');
                return (
                  <div key={idx} className="how-card">
                    <div className="how-card-title">{stepTitle}</div>
                    {stepDesc && <p className="how-card-desc">{stepDesc}</p>}
                  </div>
                );
              })}
            </div>

            <div className="labels-guide">
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155' }}>
                {t.labelsGuideHeading}
              </div>
              <div className="labels-guide-grid">
                <div className="label-guide-item">
                  <span className="badge conf-low" style={{ marginBottom: 6 }}>
                    {t.labelMustFix}
                  </span>
                  <div>{t.labelMustFixDesc}</div>
                </div>
                <div className="label-guide-item">
                  <span className="badge badge-warn" style={{ marginBottom: 6 }}>
                    {t.labelAskEngineer}
                  </span>
                  <div>{t.labelAskEngineerDesc}</div>
                </div>
                <div className="label-guide-item">
                  <span className="badge badge-ok" style={{ marginBottom: 6 }}>
                    {t.labelLooksFine}
                  </span>
                  <div>{t.labelLooksFineDesc}</div>
                </div>
              </div>
            </div>
          </div>

          <section className="consent-card" data-testid="consent-gate">
            <h2 style={{ marginTop: 0 }}>{t.consentHeading}</h2>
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
        </section>
      ) : (
        <div data-testid="main-workspace">
          {/* Guided Horizontal 6-Step Bar */}
          <nav className="stepper-bar" aria-label="Review workflow steps">
            {([1, 2, 3, 4, 5, 6] as const).map((stepNum) => {
              const isLocked =
                !hasConfirmedPlan &&
                (stepNum === 3 || stepNum === 5 || (stepNum === 6 && !deleteDoneMsg));
              const isDone =
                (stepNum === 1 && (shownFiles.length > 0 || hasConfirmedPlan)) ||
                (stepNum === 2 && hasConfirmedPlan) ||
                (stepNum === 3 && hasConfirmedPlan && persistedFindings.length > 0) ||
                (stepNum === 4 && (sitePhotos.length > 0 || siteStudy.location !== null)) ||
                (stepNum === 5 && (versions.length > 1 || rejectedProposalIds.length > 0)) ||
                (stepNum === 6 && activeSharePacket !== null);

              return (
                <button
                  key={stepNum}
                  type="button"
                  disabled={isLocked}
                  title={isLocked ? t.stepUnlockHint : undefined}
                  className={`step-tab ${activeStep === stepNum ? 'active' : ''} ${isDone ? 'done' : ''}`}
                  onClick={() => setActiveStep(stepNum)}
                  data-testid={`stepper-tab-${stepNum}`}
                >
                  {isDone && activeStep !== stepNum ? '✓ ' : ''}
                  {t.stepNavLabels[stepNum - 1]}
                </button>
              );
            })}
          </nav>

          {firebase?.authNotice && <div className="error-box" style={{ marginBottom: 14 }}>{firebase.authNotice}</div>}
          {bannerError && (
            <div className="error-box" style={{ marginBottom: 14 }} data-testid="limit-or-error-banner">
              {bannerError}
            </div>
          )}

          {/* STEP 1: Project Selection & Plan Upload */}
          {activeStep === 1 && (
            <section data-testid="workspace-step-1">
              <div className="workspace-grid">
                <div className="stack-col">
                  <section className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <h2 style={{ margin: 0 }}>
                        {t.projectsHeading} ({projects.length}/{limits.maxProjects})
                      </h2>
                      {projects.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-inline btn-secondary"
                          onClick={() => setShowNewProjectForm((v) => !v)}
                          disabled={projectLimitReached}
                          data-testid="toggle-new-project-btn"
                        >
                          {shouldShowNewProjectForm ? t.closeBtn : `+ ${t.newProjectHeading}`}
                        </button>
                      )}
                    </div>

                    {!firebase?.configured && (
                      <div className="info-box" data-testid="firebase-unconfigured-notice">
                        {formatLimitOrErrorMessage('firebase_unconfigured', lang)}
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

                    {shouldShowNewProjectForm && (
                      <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                        <h3 style={{ margin: '0 0 8px', fontSize: '1.02rem' }}>{t.newProjectHeading}</h3>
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

                          <div style={{ marginTop: 10 }}>
                            <button
                              type="button"
                              className="btn-link"
                              onClick={() => setShowOptionalProjectDetails((v) => !v)}
                            >
                              {showOptionalProjectDetails ? t.moreDetailsHideBtn : t.moreDetailsShowBtn}
                            </button>
                          </div>

                          {showOptionalProjectDetails && (
                            <>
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
                              </div>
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
                            </>
                          )}

                          <button
                            type="submit"
                            className="btn"
                            disabled={busy || projectLimitReached}
                            data-testid="create-project-btn"
                          >
                            {busy ? t.creatingBtn : t.createProjectBtn}
                          </button>
                        </form>
                      </div>
                    )}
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

                    <div className="upload-dropzone" style={{ marginTop: 12 }}>
                      <label className="field-label" style={{ marginTop: 0 }}>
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
                    </div>

                    {remainingPageSlots <= 0 && (
                      <div className="warning-box" data-testid="page-cap-banner">
                        {t.pageCapReachedMsg}
                      </div>
                    )}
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

                    <div className="field-grid" style={{ marginTop: 14 }}>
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

                    <div style={{ marginTop: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>
                          {t.savedPagesHeading} ({storageSummary.pageCount}/{storageSummary.maxPages})
                        </strong>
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

                    <div className="step-footer-nav">
                      <span className="muted" style={{ fontSize: '0.86rem' }}>
                        {t.stepNavLabels[1]}
                      </span>
                      <button
                        type="button"
                        className="btn btn-inline"
                        onClick={() => setActiveStep(2)}
                        data-testid="step-next-btn"
                      >
                        {t.stepNextBtn}
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            </section>
          )}

          {/* STEP 2: Read Plan & Confirm Measurements */}
          {activeStep === 2 && (
            <section data-testid="workspace-step-2">
              <PlanConfirmPanel
                t={t}
                lang={lang}
                files={shownFiles}
                selectedModel={selectedModel}
                onSelectModel={setSelectedModel}
                readingBusy={readingBusy}
                confirmBusy={confirmBusy}
                readingsUsed={counter.planReadingsUsed}
                maxReadingsPerDay={limits.maxPlanReadingsPerDay}
                readError={readError}
                confirmError={confirmError}
                draftPlan={draftPlan}
                draftConfirmed={draftConfirmed}
                versions={versions}
                onReadPlan={handleReadPlan}
                onStartManualDraft={handleStartManualDraft}
                onChangeDraft={handleChangeDraft}
                onConfirmPlan={handleConfirmPlan}
              />
              <div className="step-footer-nav">
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={() => setActiveStep(1)}
                  data-testid="step-back-btn"
                >
                  {t.stepBackBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-inline"
                  disabled={!hasConfirmedPlan}
                  onClick={() => setActiveStep(3)}
                  data-testid="step-next-btn"
                >
                  {t.stepNextBtn}
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Building Checks & Builder Questions */}
          {activeStep === 3 && (
            <section data-testid="workspace-step-3">
              <RuleCheckPanel
                t={t}
                lang={lang}
                latestConfirmedVersion={versions[0] || null}
                areaQuery={
                  activeLocationEdit || activeProject?.uploadLocation || activeProject?.city || city
                }
                persistedFindings={persistedFindings}
                siteStudy={siteStudy}
                phrasingBusy={phrasingBusy}
                findingsNoticeKind={findingsNoticeKind}
                findingsAiUsed={findingsAiUsed}
                onPolishFindings={handlePolishFindings}
              />
              <div className="step-footer-nav">
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={() => setActiveStep(2)}
                  data-testid="step-back-btn"
                >
                  {t.stepBackBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-inline"
                  onClick={() => setActiveStep(4)}
                  data-testid="step-next-btn"
                >
                  {t.stepNextBtn}
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: Site Study, Voice Walk & Sunlight */}
          {activeStep === 4 && (
            <section data-testid="workspace-step-4">
              <SiteStudyPanel
                t={t}
                lang={lang}
                defaultCity={activeLocationEdit || activeProject?.uploadLocation || activeProject?.city || city}
                study={siteStudy}
                photos={sitePhotos}
                maxPhotos={limits.maxPhotosPerProject}
                canFetchAirToday={canFetchOpenMeteoToday(
                  counter,
                  activeProject?.projectId || 'local_preview',
                  limits.maxOpenMeteoLookupsPerProjectPerDay
                )}
                voiceWalksUsed={counter.voiceWalksUsed}
                maxVoiceWalksPerDay={limits.maxVoiceWalksPerDay}
                busySave={siteStudyBusySave}
                saveStatus={siteStudySaveStatus}
                onAddPhoto={handleAddSitePhoto}
                onRemovePhoto={handleRemoveSitePhoto}
                onChangeStudy={(updater) => {
                  setSiteStudySaveStatus(null);
                  setSiteStudy(updater);
                }}
                onRecordAirLookup={handleRecordAirLookup}
                onConsumeVoiceWalk={handleConsumeVoiceWalk}
                onSaveStudy={handleSaveSiteStudy}
              />
              <div className="step-footer-nav">
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={() => setActiveStep(hasConfirmedPlan ? 3 : 2)}
                  data-testid="step-back-btn"
                >
                  {t.stepBackBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-inline"
                  disabled={!hasConfirmedPlan}
                  onClick={() => setActiveStep(5)}
                  data-testid="step-next-btn"
                >
                  {t.stepNextBtn}
                </button>
              </div>
            </section>
          )}

          {/* STEP 5: Suggested Fixes & Immutable Versions */}
          {activeStep === 5 && (
            <section data-testid="workspace-step-5">
              <FixesPanel
                t={t}
                lang={lang}
                versions={versions}
                areaQuery={
                  activeLocationEdit || activeProject?.uploadLocation || activeProject?.city || city
                }
                siteLat={siteStudy?.location?.lat}
                siteLng={siteStudy?.location?.lng}
                rejectedProposalIds={rejectedProposalIds}
                acceptedProposalIds={acceptedProposalIds}
                lastRerunBanner={lastRerunBanner}
                regressions={fixRegressions}
                busyFix={fixBusy}
                onAcceptProposal={handleAcceptProposal}
                onRejectProposal={handleRejectProposal}
                onUndoLastVersion={handleUndoLastVersion}
              />
              <div className="step-footer-nav">
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={() => setActiveStep(4)}
                  data-testid="step-back-btn"
                >
                  {t.stepBackBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-inline"
                  onClick={() => setActiveStep(6)}
                  data-testid="step-next-btn"
                >
                  {t.stepNextBtn}
                </button>
              </div>
            </section>
          )}

          {/* STEP 6: 3D House Studio, Share Report & Privacy */}
          {activeStep === 6 && (
            <section data-testid="workspace-step-6">
              <div className="stack-col">
                <HouseViewer3D
                  t={t}
                  lang={lang}
                  versions={versions}
                  knowledgeDefaultFloorHeightM={
                    loadKnowledgeSetInBrowser(
                      activeLocationEdit || activeProject?.uploadLocation || activeProject?.city || city
                    ).defaultFloorHeightM
                  }
                  lat={siteStudy?.location?.lat ?? 22.5726}
                  lng={siteStudy?.location?.lng ?? 88.3639}
                />

                <ShareAndDeletePanel
                  t={t}
                  lang={lang}
                  latestConfirmedVersion={versions[0] || null}
                  activeSharePacket={activeSharePacket}
                  shareBusy={shareBusy}
                  deleteBusy={deleteBusy}
                  deleteProgressMsg={deleteProgressMsg}
                  deleteDoneMsg={deleteDoneMsg}
                  onCreateShare={handleCreateShare}
                  onToggleShareActive={handleToggleShareActive}
                  onDeleteAllMyData={handleDeleteAllMyData}
                />
              </div>

              <div className="step-footer-nav">
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={() => setActiveStep(hasConfirmedPlan ? 5 : 1)}
                  data-testid="step-back-btn"
                >
                  {t.stepBackBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-inline btn-secondary"
                  onClick={() => setActiveStep(1)}
                  data-testid="back-to-projects-btn"
                >
                  {t.stepStartNewBtn}
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
