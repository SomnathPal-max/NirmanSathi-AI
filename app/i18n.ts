export type Lang = 'en' | 'hi' | 'bn';

export interface Copy {
  title: string;
  tagline: string;
  safetyLine: string;
  consentHeading: string;
  consentPoints: string[];
  consentCheckbox: string;
  consentContinueBtn: string;
  reviewNoticeLink: string;
  projectsHeading: string;
  refreshBtn: string;
  noProjectsYet: string;
  newProjectHeading: string;
  projectTitleLabel: string;
  projectTitlePlaceholder: string;
  cityLabel: string;
  uploadLocationLabel: string;
  uploadLocationPlaceholder: string;
  plotSizeLabel: string;
  floorsLabel: string;
  budgetLabel: string;
  familySizeLabel: string;
  builderNotesLabel: string;
  builderNotesPlaceholder: string;
  createProjectBtn: string;
  creatingBtn: string;
  activeProjectHeading: string;
  noActiveProject: string;
  unitSqM: string;
  unitFloors: string;
  statusHeading: string;
  serverStatus: string;
  firebaseStatus: string;
  geminiKeyStatus: string;
  allowanceHeading: string;
  projectsUsedLabel: string;
  planReadingsTodayLabel: string;
  voiceWalksTodayLabel: string;
  ready: string;
  notSet: string;
  nextStepNote: string;
  titleRequiredErr: string;
  uploadHeading: string;
  uploadPrompt: string;
  uploadHelp: string;
  processingPage: string;
  saveNotesBtn: string;
  notesSavedMsg: string;
  speakNoteBtn: string;
  stopSpeakBtn: string;
  savedPagesHeading: string;
  noPagesYet: string;
  deletePageBtn: string;
  storageUsedLabel: string;
  localPreviewWarning: string;
  tooManyPagesErr: string;
  pageCapReachedMsg: string;
  // Step 4: Plan Reading & Confirm
  readPlanHeading: string;
  readPlanBtn: string;
  readingPlanBtn: string;
  modelSelectLabel: string;
  overlayToggleShow: string;
  overlayToggleHide: string;
  draftUnconfirmedBanner: string;
  confirmedVersionBanner: string;
  checksLockedNote: string;
  checksUnlockedNote: string;
  checkFirstHeading: string;
  allClearAttentionNote: string;
  northHeading: string;
  northUnknownLabel: string;
  northBtnTop: string;
  northBtnRight: string;
  northBtnBottom: string;
  northBtnLeft: string;
  compassBtn: string;
  noCompassMsg: string;
  plotSetbacksHeading: string;
  plotWidthLabel: string;
  plotDepthLabel: string;
  plotAreaLabel: string;
  bldgHeightLabel: string;
  frontSetbackLabel: string;
  rearSetbackLabel: string;
  leftSetbackLabel: string;
  rightSetbackLabel: string;
  roomsHeading: string;
  addRoomBtn: string;
  windowsHeading: string;
  addWindowBtn: string;
  doorsHeading: string;
  addDoorBtn: string;
  stairsHeading: string;
  addStairBtn: string;
  removeItemBtn: string;
  confirmPlanBtn: string;
  confirmingPlanBtn: string;
  retryReadBtn: string;
  versionsHeading: string;
  confirmedOwnerBadge: string;
  confHigh: string;
  confMedium: string;
  confLow: string;
  widthMLabel: string;
  lengthMLabel: string;
  areaSqMLabel: string;
  heightMLabel: string;
  wallSideLabel: string;
  opensToLabel: string;
  riserMLabel: string;
  treadMLabel: string;
  compareNotesHeading: string;
  compareNotesPlaceholder: string;
  // Step 5: Rule engine & six checks
  checksHeading: string;
  checksLockedBanner: string;
  checksAreaLabel: string;
  labelMustFix: string;
  labelAskEngineer: string;
  labelLooksFine: string;
  sourcePrefix: string;
  builderQuestionPrefix: string;
  manualEntryBtn: string;
  // Step 6: Four-part findings, friendly wording & builder checklist
  polishFindingsBtn: string;
  polishingFindingsBtn: string;
  templateFallbackNotice: string;
  aiWordingNotice: string;
  builderChecklistHeading: string;
  copyQuestionsBtn: string;
  copiedQuestionsMsg: string;
  // Step 7: Site study (photos, 3 quick questions, environment notes, location, Open-Meteo air, SunCalc)
  siteStudyHeading: string;
  siteStudyIntro: string;
  sitePhotosHeading: string;
  sitePhotosCapNote: string;
  sitePhotoSlotLabel: string;
  uploadSitePhotoBtn: string;
  analyzeSitePhotosBtn: string;
  analyzingSitePhotosBtn: string;
  siteQuickQuestionsHeading: string;
  qMonsoonLabel: string;
  qRoadNoisyLabel: string;
  qWindDirLabel: string;
  yesOption: string;
  noOption: string;
  notSureOption: string;
  envNotesHeading: string;
  envNotePlaceholder: string;
  mustCheckLabel: string;
  addEnvNoteBtn: string;
  locationAirSunHeading: string;
  useMyLocationBtn: string;
  placeSearchLabel: string;
  placeSearchPlaceholder: string;
  findPlaceBtn: string;
  editLatLabel: string;
  editLngLabel: string;
  applyLocationBtn: string;
  fetchAirHintBtn: string;
  fetchingAirHintBtn: string;
  airDailyCapReached: string;
  airUnavailableMsg: string;
  airDisclaimerText: string;
  airCreditLabel: string;
  sunPathHeading: string;
  saveSiteStudyBtn: string;
  savingSiteStudyBtn: string;
  siteStudySavedMsg: string;
  siteHintsHeading: string;
  // Step 8: Live voice walk (Gemini Live + instant typed fallback)
  voiceWalkHeading: string;
  voiceWalkIntro: string;
  voiceWalkQuotaLabel: string;
  startVoiceWalkBtn: string;
  connectingVoiceWalkBtn: string;
  stopVoiceWalkBtn: string;
  switchToTypedBtn: string;
  voiceNextStepBtn: string;
  voiceSnapPhotoBtn: string;
  voiceRetakeBanner: string;
  voiceReconnectingMsg: string;
  voiceSaveNoteBtn: string;
  voiceNotesHeading: string;
  voiceFallbackPrefix: string;
  voiceCapReachedMsg: string;
  // Step 9: Fixes, immutable versions, undo & compare
  fixesHeading: string;
  fixesIntro: string;
  fixesLockedBanner: string;
  polishProposalsBtn: string;
  polishingProposalsBtn: string;
  acceptFixBtn: string;
  rejectFixBtn: string;
  fixRejectedBadge: string;
  talkToEngineerBadge: string;
  noProposalsClearMsg: string;
  allChecksReranMsg: string;
  regressionAlertPrefix: string;
  undoLastFixBtn: string;
  compareVersionsHeading: string;
  compareBaseLabel: string;
  compareTargetLabel: string;
  compareNoDiffMsg: string;
  originalKeptNote: string;
  // Step 10: 3D viewer, sun slider, before/after & preview walkthrough
  viewer3dHeading: string;
  viewer3dIntro: string;
  viewer3dLockedBanner: string;
  viewer3dBeforeBtn: string;
  viewer3dAfterBtn: string;
  viewer3dRoomsCount: string;
  viewer3dDoorsCount: string;
  viewer3dWindowsCount: string;
  viewer3dHeightLabel: string;
  sunSliderLabel: string;
  viewer3dResetViewBtn: string;
  walkthroughNotice: string;
  recordWalkthroughBtn: string;
  recordingWalkthroughBtn: string;
  downloadWalkthroughBtn: string;
  unsupportedRecordingMsg: string;
  // Step 11: Share packet & delete-my-data
  shareDeleteHeading: string;
  shareDeleteIntro: string;
  shareSectionTitle: string;
  shareSectionNote: string;
  shareLockedNote: string;
  createShareBtn: string;
  turnOffShareBtn: string;
  turnOnShareBtn: string;
  shareActiveBadge: string;
  shareOffBadge: string;
  copyShareBtn: string;
  shareCopiedMsg: string;
  deleteSectionTitle: string;
  deleteSectionNote: string;
  deleteMyDataBtn: string;
  confirmDeleteAllBtn: string;
  deletingDataBtn: string;
  cancelDeleteBtn: string;
  deleteVerifiedMsg: string;
  deletePartialMsg: string;
  shareReadOnlySubtitle: string;
  shareBackHomeLink: string;
  shareLoadingMsg: string;
  shareUnavailableTitle: string;
  shareUnavailableBody: string;
  // Professional UI: Front Hero, How It Works & Step-by-Step Navigation
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  howItWorksHeading: string;
  howItWorksSteps: string[];
  labelsGuideHeading: string;
  labelMustFixDesc: string;
  labelAskEngineerDesc: string;
  labelLooksFineDesc: string;
  statusLimitsBtn: string;
  closeBtn: string;
  moreDetailsShowBtn: string;
  moreDetailsHideBtn: string;
  activeProjectChipPrefix: string;
  stepNavLabels: [string, string, string, string, string, string];
  stepUnlockHint: string;
  stepBackBtn: string;
  stepNextBtn: string;
  stepStartNewBtn: string;
  siteTabPhotos: string;
  siteTabVoice: string;
}

export const COPY: Record<Lang, Copy> = {
  en: {
    title: 'NirmanSathi',
    tagline: 'A second opinion on your house plan',
    safetyLine:
      'A second opinion, not an approval. Structural safety and approval stay with your licensed engineer and the city.',
    consentHeading: 'Before you upload or save anything',
    consentPoints: [
      'Your uploaded floor plan, site photos, and voice are sent to Google AI to be read (with Anthropic Claude and local Ollama backup if Google AI is unavailable).',
      'Because this site runs on Google free-tier AI, Google may use what you send to improve its products.',
      'Do not upload faces or documents showing personal ID numbers.',
      'You can delete all your saved files, photos, and project records anytime with one button.'
    ],
    consentCheckbox: 'I understand and want to continue',
    consentContinueBtn: 'Continue to my projects',
    reviewNoticeLink: 'Read safety & consent notice again',
    projectsHeading: 'My Projects',
    refreshBtn: 'Refresh list',
    noProjectsYet: 'No saved projects yet. Create one below to start.',
    newProjectHeading: 'Start a New Project',
    projectTitleLabel: 'Project name',
    projectTitlePlaceholder: 'e.g. Salt Lake 2-floor house',
    cityLabel: 'City',
    uploadLocationLabel: 'Area / locality (optional, helps AI and area rules)',
    uploadLocationPlaceholder: 'e.g. Behala, Kolkata or New Town',
    plotSizeLabel: 'Plot size (sq m)',
    floorsLabel: 'Floors',
    budgetLabel: 'Budget (INR, optional)',
    familySizeLabel: 'Family size',
    builderNotesLabel: 'Builder notes (optional)',
    builderNotesPlaceholder: 'Anything your builder mentioned or you want checked...',
    createProjectBtn: 'Create project',
    creatingBtn: 'Saving...',
    activeProjectHeading: 'Selected Project',
    noActiveProject: 'Select or create a project on the left (or preview PDF upload below).',
    unitSqM: 'sq m',
    unitFloors: 'floors',
    statusHeading: 'Service Status & Free Limits',
    serverStatus: 'Server health',
    firebaseStatus: 'Database (Firestore)',
    geminiKeyStatus: 'Server Gemini key',
    allowanceHeading: 'Your Free Allowance',
    projectsUsedLabel: 'Projects saved',
    planReadingsTodayLabel: 'AI plan readings today',
    voiceWalksTodayLabel: 'Live voice walks today',
    ready: 'Ready',
    notSet: 'Waiting for Render / Firebase setup',
    nextStepNote:
      'Up to 6 shrunk pages fit per project. After saving pages, read your plan with AI or enter measurements manually below.',
    titleRequiredErr: 'Please enter a project name first.',
    uploadHeading: 'Upload Floor Plan (PDF or Photo)',
    uploadPrompt: 'Choose PDF or image file',
    uploadHelp:
      'Up to 6 pages per project. PDFs split into pages and shrink in your browser before saving to Firestore.',
    processingPage: 'Shrinking page',
    saveNotesBtn: 'Save location & builder notes',
    notesSavedMsg: 'Saved location and builder notes.',
    speakNoteBtn: 'Speak note',
    stopSpeakBtn: 'Stop mic',
    savedPagesHeading: 'Uploaded Plan Pages',
    noPagesYet: 'No plan pages uploaded yet.',
    deletePageBtn: 'Remove page',
    storageUsedLabel: 'Storage used vs free limits',
    localPreviewWarning:
      'Database is not connected on this local server, so pages are shrunk and previewed in browser memory only (not saved to cloud yet).',
    tooManyPagesErr: 'This PDF has too many pages for your remaining free page slots (max 6 pages per project).',
    pageCapReachedMsg: 'You have reached the 6-page limit for this project. Remove a page to upload another.',
    readPlanHeading: 'Read the Plan & Confirm Measurements',
    readPlanBtn: 'Read floor plan with AI',
    readingPlanBtn: 'Reading drawing...',
    modelSelectLabel: 'Free AI reader model',
    overlayToggleShow: 'Show marks over plan',
    overlayToggleHide: 'Hide marks over plan',
    draftUnconfirmedBanner:
      'Unconfirmed AI draft — check low-confidence & missing numbers first. Nothing runs until you confirm.',
    confirmedVersionBanner: 'Owner-confirmed version saved. Checks can only use confirmed numbers.',
    checksLockedNote: 'Findings, fixes, and 3D stay locked until you review and press Confirm below.',
    checksUnlockedNote: 'Confirmed measurements are saved as an immutable version ready for checks, fixes, and 3D.',
    checkFirstHeading: 'Check these uncertain or unread items first',
    allClearAttentionNote: 'No low-confidence or unread items flagged — please still double-check your dimensions in metres.',
    northHeading: 'North Direction',
    northUnknownLabel: 'Unknown — pick which edge of your drawing faces North, or tap Phone compass',
    northBtnTop: 'Top = North (0°)',
    northBtnRight: 'Right = North (90°)',
    northBtnBottom: 'Bottom = North (180°)',
    northBtnLeft: 'Left = North (270°)',
    compassBtn: 'Use device compass',
    noCompassMsg: 'No live compass sensor found on this browser — use the direction buttons above.',
    plotSetbacksHeading: 'Plot Size & Boundary Gaps (metres)',
    plotWidthLabel: 'Plot width (m)',
    plotDepthLabel: 'Plot depth (m)',
    plotAreaLabel: 'Plot area (sq m)',
    bldgHeightLabel: 'Building height (m)',
    frontSetbackLabel: 'Front setback (m)',
    rearSetbackLabel: 'Rear setback (m)',
    leftSetbackLabel: 'Left setback (m)',
    rightSetbackLabel: 'Right setback (m)',
    roomsHeading: 'Rooms (low-confidence asked first)',
    addRoomBtn: '+ Add room',
    windowsHeading: 'Windows (wall side, exposure, metres)',
    addWindowBtn: '+ Add window',
    doorsHeading: 'Doors (metres)',
    addDoorBtn: '+ Add door',
    stairsHeading: 'Stairs (metres)',
    addStairBtn: '+ Add stair',
    removeItemBtn: 'Remove',
    confirmPlanBtn: 'Confirm measurements & save version',
    confirmingPlanBtn: 'Saving version...',
    retryReadBtn: 'Retry AI plan reading',
    versionsHeading: 'Saved Immutable Plan Versions',
    confirmedOwnerBadge: 'Confirmed by owner',
    confHigh: 'high confidence',
    confMedium: 'medium confidence',
    confLow: 'low confidence',
    widthMLabel: 'Width (m)',
    lengthMLabel: 'Length (m)',
    areaSqMLabel: 'Area (sq m)',
    heightMLabel: 'Height (m)',
    wallSideLabel: 'Wall side',
    opensToLabel: 'Opens to',
    riserMLabel: 'Riser (m)',
    treadMLabel: 'Tread (m)',
    compareNotesHeading: 'Optional: Compare beside your own hand-written notes',
    compareNotesPlaceholder: 'Paste your hand-written room/window list to compare side-by-side...',
    checksHeading: 'Building Checks (Six Deterministic Checks)',
    checksLockedBanner:
      'Rule checks stay locked until you review and confirm your measurements above. No unconfirmed AI number is ever checked.',
    checksAreaLabel: 'Rules applied from knowledge/',
    labelMustFix: 'Must fix',
    labelAskEngineer: 'Ask engineer',
    labelLooksFine: 'Looks fine',
    sourcePrefix: 'Source',
    builderQuestionPrefix: 'Question for your builder'
    ,
    manualEntryBtn: 'Enter measurements manually',
    polishFindingsBtn: 'Polish wording with AI',
    polishingFindingsBtn: 'Writing friendly findings...',
    templateFallbackNotice:
      'Using verified template wording built directly from your confirmed measurements and rule sources.',
    aiWordingNotice:
      'Polished in your selected language using free Gemini Flash-Lite; all measurements and rule sources verified unchanged.',
    builderChecklistHeading: 'Questions to Ask Your Builder',
    copyQuestionsBtn: 'Copy builder questions',
    copiedQuestionsMsg: 'Questions copied!',
    siteStudyHeading: 'Site Study (Plot Photos, Surroundings, Air & Sun)',
    siteStudyIntro:
      'Add up to 8 plot photos (automatically shrunk to 1,024 px max), answer 3 quick questions, set your place, and check sunlight & regional air hints. Nothing guesses plot measurements.',
    sitePhotosHeading: 'Plot Photos (up to 8 per project, max 1,024 px)',
    sitePhotosCapNote: 'Used photos',
    sitePhotoSlotLabel: 'Photo view / slot',
    uploadSitePhotoBtn: 'Choose photo to shrink & add',
    analyzeSitePhotosBtn: 'Get hints from photos (free AI)',
    analyzingSitePhotosBtn: 'Checking site photos...',
    siteQuickQuestionsHeading: 'Three Quick Plot Questions',
    qMonsoonLabel: 'Does monsoon rain water collect near the plot?',
    qRoadNoisyLabel: 'Is the street in front noisy or busy?',
    qWindDirLabel: 'Which side does main breeze / wind come from?',
    yesOption: 'Yes',
    noOption: 'No',
    notSureOption: 'Not sure',
    envNotesHeading: 'Extra Environment Details & Concerns',
    envNotePlaceholder: 'e.g., Damp boundary wall on West side or low electric wire near gate...',
    mustCheckLabel: 'Must check (guarantee this appears in findings)',
    addEnvNoteBtn: '+ Add site note',
    locationAirSunHeading: 'Place, Sun Path & Regional Air Quality Hint',
    useMyLocationBtn: 'Use device GPS location',
    placeSearchLabel: 'Search city or area name',
    placeSearchPlaceholder: 'e.g., Salt Lake Kolkata',
    findPlaceBtn: 'Find place',
    editLatLabel: 'Latitude (deg)',
    editLngLabel: 'Longitude (deg)',
    applyLocationBtn: 'Update place & sun path',
    fetchAirHintBtn: 'Check regional air hint (1/day)',
    fetchingAirHintBtn: 'Fetching Open-Meteo hint...',
    airDailyCapReached: "Today's regional air lookup (1 per project per day) is already saved above.",
    airUnavailableMsg: 'Air hint unavailable right now.',
    airDisclaimerText: 'Regional hint, not a reading at your plot.',
    airCreditLabel: 'Air data via Open-Meteo',
    sunPathHeading: 'Sun Path Today (SunCalc)',
    saveSiteStudyBtn: 'Save site study & apply hints to findings',
    savingSiteStudyBtn: 'Saving site study...',
    siteStudySavedMsg: 'Site study saved and applied to findings as hints from your photos and answers.',
    siteHintsHeading: 'Hints from your photos and answers',
    voiceWalkHeading: 'Live Voice Walk (Gemini Live — EN / HI / BN)',
    voiceWalkIntro:
      'Walk around your plot with voice & camera one step at a time (~2 min video chunks reconnect automatically). Key stays on server.',
    voiceWalkQuotaLabel: 'Voice walks today',
    startVoiceWalkBtn: 'Start live voice walk',
    connectingVoiceWalkBtn: 'Connecting live voice...',
    stopVoiceWalkBtn: 'Pause / stop voice walk',
    switchToTypedBtn: 'Switch to typed form at this step',
    voiceNextStepBtn: 'Next step',
    voiceSnapPhotoBtn: 'Snap photo for this step',
    voiceRetakeBanner: 'AI asked for a clearer retake (blurry or dark frame). Hold steady and point cleanly.',
    voiceReconnectingMsg: 'Reconnecting live walk smoothly from unfinished step...',
    voiceSaveNoteBtn: 'Save latest reply as note',
    voiceNotesHeading: 'Voice walk notes saved',
    voiceFallbackPrefix: 'Switched to typed form at step',
    voiceCapReachedMsg: "Today's free voice walk limit (3 per day) is reached — switched to the typed form at this exact step.",
    fixesHeading: 'Suggested Fixes & Immutable Plan Versions',
    fixesIntro:
      'Accepting a single non-structural fix creates a brand-new saved version, preserves the original v1 forever, and re-runs all six checks automatically.',
    fixesLockedBanner: 'Confirm your measurements above before fix proposals can be prepared.',
    polishProposalsBtn: 'Polish reasons (free AI)',
    polishingProposalsBtn: 'Polishing reasons...',
    acceptFixBtn: 'Accept fix & save version',
    rejectFixBtn: 'Reject',
    fixRejectedBadge: 'Rejected — plan data unchanged',
    talkToEngineerBadge: 'Talk to your engineer',
    noProposalsClearMsg: 'No automatic window or stair adjustments needed on this version.',
    allChecksReranMsg: 'All six deterministic checks re-ran automatically on the new version',
    regressionAlertPrefix: 'New check notice introduced:',
    undoLastFixBtn: 'Undo last fix',
    compareVersionsHeading: 'Saved Version History & Side-by-Side Comparison',
    compareBaseLabel: 'Compare from older version',
    compareTargetLabel: 'Compare with version',
    compareNoDiffMsg: 'No measurement differences between these two versions.',
    originalKeptNote: 'v1 original stays untouched permanently.',
    viewer3dHeading: '3D Model, Sun Slider & Preview Walkthrough',
    viewer3dIntro:
      'Built deterministically from your confirmed plan measurements (walls, floor slabs, door/window cutouts, and height from rule/plan data — never AI drawn).',
    viewer3dLockedBanner: 'Confirm your measurements above before the 3D house viewer is shown.',
    viewer3dBeforeBtn: 'Before (Original)',
    viewer3dAfterBtn: 'After (Current)',
    viewer3dRoomsCount: 'Rooms',
    viewer3dDoorsCount: 'Doors',
    viewer3dWindowsCount: 'Windows',
    viewer3dHeightLabel: 'Floor height',
    sunSliderLabel: 'Sun time slider',
    viewer3dResetViewBtn: 'Reset 3D view',
    walkthroughNotice: 'preview walkthrough (deterministic camera path from confirmed plan — not AI video)',
    recordWalkthroughBtn: 'Record preview walkthrough (~15s)',
    recordingWalkthroughBtn: 'Recording preview walkthrough (~15s)...',
    downloadWalkthroughBtn: 'Download walkthrough video',
    unsupportedRecordingMsg:
      'This browser cannot record video directly from a 3D canvas (e.g., iOS Safari lacks captureStream) — interactive 3D view still works above.',
    shareDeleteHeading: 'Share Report & Delete My Data',
    shareDeleteIntro:
      'Create a read-only link for your family, builder, or engineer (no sign-in needed), turn it off anytime, or erase all stored data permanently.',
    shareSectionTitle: 'Read-Only Share Packet',
    shareSectionNote:
      'Copies current confirmed measurements, findings with sources, builder questions, site hints, and 3D view into an unguessable link.',
    shareLockedNote: 'Confirm your measurements above before generating a share link.',
    createShareBtn: 'Create share link',
    turnOffShareBtn: 'Turn off sharing',
    turnOnShareBtn: 'Turn sharing back on',
    shareActiveBadge: 'Link active (no sign-in required)',
    shareOffBadge: 'Sharing turned off',
    copyShareBtn: 'Copy share link',
    shareCopiedMsg: 'Link copied!',
    deleteSectionTitle: 'Delete My Data',
    deleteSectionNote:
      'Deletes all projects, plan pages, plot photos, findings, versions, voice notes, daily counts, and active share links in small batches and verifies removal.',
    deleteMyDataBtn: 'Delete my data',
    confirmDeleteAllBtn: 'Yes, delete everything',
    deletingDataBtn: 'Deleting & verifying...',
    cancelDeleteBtn: 'Cancel',
    deleteVerifiedMsg: 'All your files, photos, versions, and share links are gone (verified).',
    deletePartialMsg:
      'Today’s free database write limit paused cleanup midway — some records remain and can be deleted tomorrow.',
    shareReadOnlySubtitle: 'Read-only second-opinion report shared by the homeowner',
    shareBackHomeLink: 'Open NirmanSathi home',
    shareLoadingMsg: 'Loading shared report...',
    shareUnavailableTitle: 'Share link unavailable',
    shareUnavailableBody:
      'This share link has been turned off by the owner, deleted, or never existed.',
    heroEyebrow: 'Independent Homebuyer Plan Review',
    heroTitle: 'Get a calm, sourced second opinion on your house plan before bricks are laid',
    heroSubtitle:
      'Upload your builder drawing, check and confirm every dimension yourself, verify written municipal rules, inspect plot sunlight in 3D, and save sharper questions for your builder and engineer.',
    howItWorksHeading: 'How NirmanSathi works',
    howItWorksSteps: [
      '1. Project & plan upload — Start a project and add up to 6 PDF or photo plan pages shrunk privately inside your browser.',
      '2. Review & confirm measurements — AI reads rooms, doors, windows, and stairs; nothing runs until you verify each dimension in metres.',
      '3. Check rules, plot light & fixes — Run deterministic building checks citing municipal clauses, add site photos and sunlight/air hints, and test fixes as new saved versions.',
      '4. Inspect 3D & share privately — Explore rooms and daily shadows in interactive 3D, record a preview walkthrough, or share a revocable read-only report link.'
    ],
    labelsGuideHeading: 'What each second-opinion label means',
    labelMustFixDesc: 'Confirmed measurements fall below written rule thresholds — ask your builder to adjust.',
    labelAskEngineerDesc: 'Missing numbers or structural items — confirm directly with your licensed engineer.',
    labelLooksFineDesc: 'Meets the written rule values stored for your selected municipality.',
    statusLimitsBtn: 'Service & Free Limits',
    closeBtn: 'Close',
    moreDetailsShowBtn: 'Add optional project details (plot size, budget, family size, builder notes)',
    moreDetailsHideBtn: 'Hide optional project details',
    activeProjectChipPrefix: 'Project',
    stepNavLabels: [
      '1. Project & Plan',
      '2. Read & Confirm',
      '3. Findings',
      '4. Site & Sunlight',
      '5. Fixes & Versions',
      '6. 3D & Share'
    ],
    stepUnlockHint: 'Confirm your plan measurements in Step 2 first to unlock findings, fixes, and 3D.',
    stepBackBtn: '<- Back',
    stepNextBtn: 'Continue to next step ->',
    stepStartNewBtn: 'Back to Projects',
    siteTabPhotos: 'Plot Photos, Questions & Sunlight',
    siteTabVoice: 'Live Voice & Camera Walk'
  },
  hi: {
    title: 'निर्माणसाथी',
    tagline: 'आपके घर के नक़्शे पर एक दूसरी राय',
    safetyLine:
      'यह एक दूसरी राय है, मंज़ूरी नहीं। ढाँचे की मज़बूती और मंज़ूरी आपके लाइसेंस प्राप्त इंजीनियर और नगर निगम के पास रहती है।',
    consentHeading: 'कुछ भी भेजने या सहेजने से पहले पढ़ें',
    consentPoints: [
      'आपका नक़्शा, ज़मीन की फ़ोटो और आवाज़ पढ़ने के लिए Google AI को भेजे जाते हैं (और Google AI न चलने पर Anthropic Claude या लोकल Ollama बैकअप का उपयोग होता है)।',
      'यह वेबसाइट Google के मुफ़्त टियर पर चलती है, इसलिए Google अपने उत्पाद सुधारने के लिए भेजी गई सामग्री का उपयोग कर सकता है।',
      'चेहरे या व्यक्तिगत पहचान नंबर वाले दस्तावेज़ अपलोड न करें।',
      'आप एक बटन से अपनी सारी फ़ाइलें, फ़ोटो और प्रोजेक्ट डेटा कभी भी हटा सकते हैं।'
    ],
    consentCheckbox: 'मैं समझ गया/गई हूँ और आगे बढ़ना चाहता/चाहती हूँ',
    consentContinueBtn: 'मेरे प्रोजेक्ट खोलें',
    reviewNoticeLink: 'सुरक्षा और सहमति सूचना फिर से पढ़ें',
    projectsHeading: 'मेरे प्रोजेक्ट',
    refreshBtn: 'सूची रीफ़्रेश करें',
    noProjectsYet: 'अभी कोई प्रोजेक्ट नहीं है। शुरू करने के लिए नीचे नया प्रोजेक्ट बनाएँ।',
    newProjectHeading: 'नया प्रोजेक्ट शुरू करें',
    projectTitleLabel: 'प्रोजेक्ट का नाम',
    projectTitlePlaceholder: 'जैसे: सॉल्ट लेक 2-मंज़िला घर',
    cityLabel: 'शहर',
    uploadLocationLabel: 'इलाका / स्थान (वैकल्पिक, AI और क्षेत्रीय नियमों के लिए)',
    uploadLocationPlaceholder: 'जैसे: बेहाला, कोलकाता',
    plotSizeLabel: 'प्लॉट का आकार (वर्ग मीटर / sq m)',
    floorsLabel: 'मंज़िलें',
    budgetLabel: 'बजट (₹, वैकल्पिक)',
    familySizeLabel: 'परिवार के सदस्य',
    builderNotesLabel: 'बिल्डर नोट्स (वैकल्पिक)',
    builderNotesPlaceholder: 'बिल्डर ने जो कहा हो या जो जाँचवानी हो...',
    createProjectBtn: 'प्रोजेक्ट बनाएँ',
    creatingBtn: 'सहेजा जा रहा है...',
    activeProjectHeading: 'चुना गया प्रोजेक्ट',
    noActiveProject: 'बाईं ओर से कोई प्रोजेक्ट चुनें या बनाएँ।',
    unitSqM: 'sq m',
    unitFloors: 'मंज़िल',
    statusHeading: 'सेवा स्थिति और मुफ़्त सीमाएँ',
    serverStatus: 'सर्वर स्थिति',
    firebaseStatus: 'डेटाबेस (Firestore)',
    geminiKeyStatus: 'सर्वर Gemini कुंजी',
    allowanceHeading: 'आपकी मुफ़्त दैनिक सीमा',
    projectsUsedLabel: 'सहेजे गए प्रोजेक्ट',
    planReadingsTodayLabel: 'आज AI नक़्शा जाँच',
    voiceWalksTodayLabel: 'आज लाइव वॉइस वॉक',
    ready: 'तैयार',
    notSet: 'Render / Firebase सेटअप बाकी है',
    nextStepNote:
      'प्रति प्रोजेक्ट अधिकतम 6 छोटे पन्ने सहेजे जा सकते हैं। पन्ने सहेजने के बाद नीचे AI से पढ़वाएँ या माप खुद लिखें।',
    titleRequiredErr: 'कृपया पहले प्रोजेक्ट का नाम लिखें।',
    uploadHeading: 'फ़्लोर प्लान अपलोड करें (PDF या फ़ोटो)',
    uploadPrompt: 'PDF या इमेज फ़ाइल चुनें',
    uploadHelp:
      'प्रति प्रोजेक्ट अधिकतम 6 पन्ने। PDF पन्ने ब्राउज़र में अलग होकर छोटे हो जाते हैं।',
    processingPage: 'पन्ना छोटा हो रहा है',
    saveNotesBtn: 'इलाका और बिल्डर नोट्स सहेजें',
    notesSavedMsg: 'इलाका और बिल्डर नोट्स सहेजे गए।',
    speakNoteBtn: 'बोलकर लिखें',
    stopSpeakBtn: 'माइक रोकें',
    savedPagesHeading: 'अपलोड किए गए नक़्शे के पन्ने',
    noPagesYet: 'अभी कोई पन्ना अपलोड नहीं हुआ है।',
    deletePageBtn: 'पन्ना हटाएँ',
    storageUsedLabel: 'मुफ़्त सीमा में उपयोग किया गया स्थान',
    localPreviewWarning:
      'इस लोकल सर्वर पर डेटाबेस जुड़ा नहीं है, इसलिए पन्ने केवल ब्राउज़र में छोटे होकर दिख रहे हैं (क्लाउड में सहेजे नहीं गए)।',
    tooManyPagesErr: 'इस PDF में शेष मुफ़्त पन्नों की सीमा से अधिक पन्ने हैं (अधिकतम 6 पन्ने)।',
    pageCapReachedMsg: 'इस प्रोजेक्ट की 6 पन्नों की सीमा पूरी हो गई है।',
    readPlanHeading: 'नक़्शा पढ़ें और माप की पुष्टि करें',
    readPlanBtn: 'AI से फ़्लोर प्लान पढ़वाएँ',
    readingPlanBtn: 'नक़्शा पढ़ा जा रहा है...',
    modelSelectLabel: 'मुफ़्त AI रीडर मॉडल',
    overlayToggleShow: 'नक़्शे पर निशान दिखाएँ',
    overlayToggleHide: 'नक़्शे पर निशान छिपाएँ',
    draftUnconfirmedBanner:
      'अपुष्ट AI ड्राफ़्ट — पहले कम-भरोसे और छूटे हुए नंबर जाँचें। आपकी पुष्टि से पहले कोई जाँच नहीं चलेगी।',
    confirmedVersionBanner: 'मालिक द्वारा पुष्ट संस्करण सहेजा गया। आगे केवल पुष्ट माप ही उपयोग होंगे।',
    checksLockedNote: 'नीचे पुष्टि करने तक नतीजे, सुधार और 3D बंद रहेंगे।',
    checksUnlockedNote: 'पुष्ट माप सहेजे जा चुके हैं और जाँच, सुधार व 3D के लिए तैयार हैं।',
    checkFirstHeading: 'पहले इन अस्पष्ट या न पढ़े गए बिंदुओं को जाँचें',
    allClearAttentionNote: 'कोई कम-भरोसे वाला बिंदु नहीं मिला — फिर भी मीटर (m) में सभी माप जाँच लें।',
    northHeading: 'उत्तर दिशा (North)',
    northUnknownLabel: 'अज्ञात — चुनें कि नक़्शे का कौन सा किनारा उत्तर है, या फ़ोन कंपास चलाएँ',
    northBtnTop: 'ऊपर = उत्तर (0°)',
    northBtnRight: 'दाएँ = उत्तर (90°)',
    northBtnBottom: 'नीचे = उत्तर (180°)',
    northBtnLeft: 'बाएँ = उत्तर (270°)',
    compassBtn: 'डिवाइस कंपास उपयोग करें',
    noCompassMsg: 'इस ब्राउज़र में लाइव कंपास सेंसर नहीं मिला — ऊपर दिए दिशा बटन चुनें।',
    plotSetbacksHeading: 'प्लॉट और चारों ओर की खुली जगह (मीटर में)',
    plotWidthLabel: 'प्लॉट की चौड़ाई (m)',
    plotDepthLabel: 'प्लॉट की गहराई (m)',
    plotAreaLabel: 'प्लॉट क्षेत्रफल (sq m)',
    bldgHeightLabel: 'भवन की ऊँचाई (m)',
    frontSetbackLabel: 'आगे की जगह / सेटबैक (m)',
    rearSetbackLabel: 'पीछे की जगह (m)',
    leftSetbackLabel: 'बाईं जगह (m)',
    rightSetbackLabel: 'दाईं जगह (m)',
    roomsHeading: 'कमरे (कम भरोसे वाले सबसे पहले)',
    addRoomBtn: '+ कमरा जोड़ें',
    windowsHeading: 'खिड़कियाँ (दीवार, दिशा, मीटर)',
    addWindowBtn: '+ खिड़की जोड़ें',
    doorsHeading: 'दरवाज़े (मीटर)',
    addDoorBtn: '+ दरवाज़ा जोड़ें',
    stairsHeading: 'सीढ़ियाँ (मीटर)',
    addStairBtn: '+ सीढ़ी जोड़ें',
    removeItemBtn: 'हटाएँ',
    confirmPlanBtn: 'माप की पुष्टि करें और संस्करण सहेजें',
    confirmingPlanBtn: 'संस्करण सहेजा जा रहा है...',
    retryReadBtn: 'AI से फिर पढ़वाएँ',
    versionsHeading: 'सहेजे गए अपरिवर्तनीय नक़्शा संस्करण',
    confirmedOwnerBadge: 'मालिक द्वारा पुष्ट',
    confHigh: 'उच्च भरोसा',
    confMedium: 'मध्यम भरोसा',
    confLow: 'कम भरोसा',
    widthMLabel: 'चौड़ाई (m)',
    lengthMLabel: 'लंबाई (m)',
    areaSqMLabel: 'क्षेत्रफल (sq m)',
    heightMLabel: 'ऊँचाई (m)',
    wallSideLabel: 'दीवार की दिशा',
    opensToLabel: 'कहाँ खुलती है',
    riserMLabel: 'राइज़र / उठान (m)',
    treadMLabel: 'ट्रेड / पैर रखने की गहराई (m)',
    compareNotesHeading: 'वैकल्पिक: अपने हाथ से लिखे नोट्स से तुलना करें',
    compareNotesPlaceholder: 'साथ में तुलना करने के लिए हाथ से लिखे कमरे/खिड़की के माप यहाँ चिपकाएँ...',
    checksHeading: 'नक़्शा नियम जाँच (छह ठोस जाँच)',
    checksLockedBanner:
      'ऊपर माप की पुष्टि करने तक नियम जाँच बंद रहती है। अपुष्ट AI नंबर कभी नहीं जाँचे जाते।',
    checksAreaLabel: 'लागू नियम स्रोत (knowledge/)',
    labelMustFix: 'सुधार आवश्यक (Must fix)',
    labelAskEngineer: 'इंजीनियर से पूछें (Ask engineer)',
    labelLooksFine: 'ठीक दिखता है (Looks fine)',
    sourcePrefix: 'नियम स्रोत',
    builderQuestionPrefix: 'बिल्डर से पूछने के लिए सवाल',
    manualEntryBtn: 'माप स्वयं दर्ज करें',
    polishFindingsBtn: 'AI से आसान भाषा में लिखें',
    polishingFindingsBtn: 'आसान भाषा लिखी जा रही है...',
    templateFallbackNotice:
      'आपके पुष्ट माप और नियम स्रोतों से बनी मानक टेम्पलेट भाषा दिखाई जा रही है।',
    aiWordingNotice:
      'मुफ़्त Gemini Flash-Lite द्वारा आपकी भाषा में लिखा गया; सभी नंबर और नियम स्रोत ज्यों के त्यों हैं।',
    builderChecklistHeading: 'बिल्डर से पूछने के लिए सवाल सूची',
    copyQuestionsBtn: 'सवाल कॉपी करें',
    copiedQuestionsMsg: 'सवाल कॉपी हो गए!',
    siteStudyHeading: 'ज़मीन / साइट अध्ययन (फ़ोटो, आस-पास, हवा और धूप)',
    siteStudyIntro:
      'अधिकतम 8 प्लॉट फ़ोटो जोड़ें (अपने आप 1,024 px तक छोटे होंगे), 3 छोटे सवालों के जवाब दें, जगह चुनें, और धूप व क्षेत्रीय हवा संकेत देखें। इससे कोई प्लॉट माप अनुमानित नहीं की जाती।',
    sitePhotosHeading: 'प्लॉट की फ़ोटो (प्रति प्रोजेक्ट अधिकतम 8, max 1,024 px)',
    sitePhotosCapNote: 'सहेजी गई फ़ोटो',
    sitePhotoSlotLabel: 'फ़ोटो का हिस्सा / दिशा',
    uploadSitePhotoBtn: 'फ़ोटो चुनें (छोटी करके जोड़ें)',
    analyzeSitePhotosBtn: 'फ़ोटो से संकेत निकालें (मुफ़्त AI)',
    analyzingSitePhotosBtn: 'फ़ोटो देखे जा रहे हैं...',
    siteQuickQuestionsHeading: 'तीन त्वरित साइट सवाल',
    qMonsoonLabel: 'क्या मानसून में प्लॉट के पास बारिश का पानी जमा होता है?',
    qRoadNoisyLabel: 'क्या सामने की सड़क पर ज़्यादा शोर या ट्रैफ़िक रहता है?',
    qWindDirLabel: 'मुख्य हवा ज़्यादातर किस दिशा से आती है?',
    yesOption: 'हाँ',
    noOption: 'नहीं',
    notSureOption: 'पक्का नहीं',
    envNotesHeading: 'आस-पास की अतिरिक्त जानकारी और चिंताएँ',
    envNotePlaceholder: 'जैसे: पश्चिम दिशा की दीवार पर सीलन या गेट के ऊपर बिजली का तार...',
    mustCheckLabel: 'ज़रूर जाँचें (Must check — नतीजों में पक्का दिखाएँ)',
    addEnvNoteBtn: '+ साइट नोट जोड़ें',
    locationAirSunHeading: 'जगह, धूप की दिशा और क्षेत्रीय हवा संकेत',
    useMyLocationBtn: 'डिवाइस GPS लोकेशन उपयोग करें',
    placeSearchLabel: 'शहर या इलाके का नाम खोजें',
    placeSearchPlaceholder: 'जैसे: Salt Lake Kolkata',
    findPlaceBtn: 'जगह खोजें',
    editLatLabel: 'अक्षांश / Latitude (deg)',
    editLngLabel: 'देशांतर / Longitude (deg)',
    applyLocationBtn: 'जगह व धूप पथ अपडेट करें',
    fetchAirHintBtn: 'क्षेत्रीय हवा संकेत देखें (1/दिन)',
    fetchingAirHintBtn: 'Open-Meteo संकेत लाया जा रहा है...',
    airDailyCapReached: 'इस प्रोजेक्ट के लिए आज की क्षेत्रीय हवा जाँच (प्रतिदिन 1) पहले ही सहेजी जा चुकी है।',
    airUnavailableMsg: 'हवा की जानकारी अभी उपलब्ध नहीं है।',
    airDisclaimerText: 'क्षेत्रीय संकेत, आपके प्लॉट की माप नहीं।',
    airCreditLabel: 'हवा डेटा: Open-Meteo',
    sunPathHeading: 'आज का धूप पथ (SunCalc)',
    saveSiteStudyBtn: 'साइट अध्ययन सहेजें और नतीजों में संकेत जोड़ें',
    savingSiteStudyBtn: 'साइट अध्ययन सहेजा जा रहा है...',
    siteStudySavedMsg: 'साइट अध्ययन सहेजा गया और आपके फ़ोटो व उत्तरों से संकेत के रूप में नतीजों में जुड़ गया।',
    siteHintsHeading: 'आपके फ़ोटो और उत्तरों से संकेत',
    voiceWalkHeading: 'लाइव वॉइस वॉक (Gemini Live — EN / HI / BN)',
    voiceWalkIntro:
      'आवाज़ और कैमरे से एक-एक दिशा का जायज़ा लें (~2 मिनट के वीडियो हिस्से अपने-आप फिर जुड़ते हैं)। AI कुंजी हमेशा सर्वर पर रहती है।',
    voiceWalkQuotaLabel: 'आज की वॉइस वॉक',
    startVoiceWalkBtn: 'लाइव वॉइस वॉक शुरू करें',
    connectingVoiceWalkBtn: 'लाइव आवाज़ जुड़ रही है...',
    stopVoiceWalkBtn: 'वॉइस वॉक रोकें',
    switchToTypedBtn: 'यहीं टाइप फ़ॉर्म पर जाएँ',
    voiceNextStepBtn: 'अगला चरण',
    voiceSnapPhotoBtn: 'इस हिस्से की फ़ोटो लें',
    voiceRetakeBanner: 'AI ने धुंधले या अँधेरे फ़ोटो के कारण फिर से दिखाने को कहा है। कैमरा स्थिर रखें।',
    voiceReconnectingMsg: 'अधूरे चरण से लाइव वॉक फिर जुड़ रही है...',
    voiceSaveNoteBtn: 'अंतिम जवाब नोट में सहेजें',
    voiceNotesHeading: 'सहेजे गए वॉइस वॉक नोट्स',
    voiceFallbackPrefix: 'इस चरण पर टाइप फ़ॉर्म खोला गया:',
    voiceCapReachedMsg: 'आज की मुफ़्त वॉइस वॉक सीमा (प्रतिदिन 3) पूरी हो गई — यहीं इसी चरण पर टाइप फ़ॉर्म खोला गया है।',
    fixesHeading: 'सुझाए गए सुधार और अपरिवर्तनीय संस्करण',
    fixesIntro:
      'एक ग़ैर-संरचनात्मक सुधार स्वीकार करने पर नया संस्करण बनता है, मूल v1 हमेशा ज्यों का त्यों रहता है, और सभी छह जाँचें फिर से चलती हैं।',
    fixesLockedBanner: 'सुधार सुझाव देखने से पहले ऊपर माप की पुष्टि करें।',
    polishProposalsBtn: 'कारण आसान भाषा में लिखें (मुफ़्त AI)',
    polishingProposalsBtn: 'कारण लिखे जा रहे हैं...',
    acceptFixBtn: 'सुधार मानें और नया संस्करण सहेजें',
    rejectFixBtn: 'अस्वीकार करें',
    fixRejectedBadge: 'अस्वीकार किया गया — माप नहीं बदले',
    talkToEngineerBadge: 'इंजीनियर से बात करें',
    noProposalsClearMsg: 'इस संस्करण में किसी खिड़की या सीढ़ी के स्वतः सुधार की ज़रूरत नहीं है।',
    allChecksReranMsg: 'नए संस्करण पर सभी छह ठोस जाँचें अपने आप फिर चलीं',
    regressionAlertPrefix: 'नया जाँच संकेत मिला:',
    undoLastFixBtn: 'अंतिम सुधार वापस लें (Undo)',
    compareVersionsHeading: 'संस्करण इतिहास और आमने-सामने तुलना',
    compareBaseLabel: 'पुराने संस्करण से तुलना करें',
    compareTargetLabel: 'नए संस्करण से तुलना करें',
    compareNoDiffMsg: 'इन दोनों संस्करणों के माप में कोई अंतर नहीं है।',
    originalKeptNote: 'मूल v1 बिना बदले इतिहास में हमेशा बना रहता है।',
    viewer3dHeading: '3D मॉडल, धूप स्लाइडर और प्रीव्यू वॉकथ्रू',
    viewer3dIntro:
      'यह 3D घर केवल आपके पुष्ट माप से बना है (दीवारें, फ़र्श, दरवाज़े/खिड़की के कटआउट और नियम/नक़्शे की ऊँचाई — AI द्वारा चित्रित नहीं)।',
    viewer3dLockedBanner: '3D मॉडल देखने के लिए ऊपर माप की पुष्टि करें।',
    viewer3dBeforeBtn: 'पहले (मूल v1)',
    viewer3dAfterBtn: 'बाद में (नया संस्करण)',
    viewer3dRoomsCount: 'कमरे',
    viewer3dDoorsCount: 'दरवाज़े',
    viewer3dWindowsCount: 'खिड़कियाँ',
    viewer3dHeightLabel: 'मंज़िल ऊँचाई',
    sunSliderLabel: 'धूप का समय स्लाइडर',
    viewer3dResetViewBtn: '3D दृश्य रीसेट करें',
    walkthroughNotice: 'preview walkthrough (पुष्ट नक़्शे से बना कैमरा वॉक — AI वीडियो नहीं)',
    recordWalkthroughBtn: 'प्रीव्यू वॉकथ्रू रिकॉर्ड करें (~15 सेकंड)',
    recordingWalkthroughBtn: 'प्रीव्यू वॉकथ्रू रिकॉर्ड हो रहा है (~15s)...',
    downloadWalkthroughBtn: 'वॉकथू वीडियो डाउनलोड करें',
    unsupportedRecordingMsg:
      'यह ब्राउज़र 3D कैनवास से सीधे वीडियो रिकॉर्ड नहीं कर सकता (जैसे कुछ मोबाइल ब्राउज़र में captureStream नहीं होता) — ऊपर 3D दृश्य फिर भी काम करता है।',
    shareDeleteHeading: 'रिपोर्ट साझा करें और मेरा डेटा हटाएँ',
    shareDeleteIntro:
      'परिवार, ठेकेदार या इंजीनियर के लिए बिना साइन-इन वाला रीड-ओनली लिंक बनाएँ, इसे कभी भी बंद करें, या अपना सारा सहेजा गया डेटा हमेशा के लिए हटाएँ।',
    shareSectionTitle: 'रीड-ओनली शेयर पैकेट',
    shareSectionNote:
      'आपके पुष्ट माप, स्रोतों सहित निष्कर्ष, ठेकेदार से पूछने वाले सवाल, ज़मीन के संकेत और 3D दृश्य की एक कॉपी अनदेखे लिंक में सहेजता है।',
    shareLockedNote: 'शेयर लिंक बनाने से पहले ऊपर अपने माप की पुष्टि करें।',
    createShareBtn: 'शेयर लिंक बनाएँ',
    turnOffShareBtn: 'शेयरिंग बंद करें',
    turnOnShareBtn: 'शेयरिंग फिर चालू करें',
    shareActiveBadge: 'लिंक चालू है (साइन-इन ज़रूरी नहीं)',
    shareOffBadge: 'शेयरिंग बंद कर दी गई है',
    copyShareBtn: 'शेयर लिंक कॉपी करें',
    shareCopiedMsg: 'लिंक कॉपी हो गया!',
    deleteSectionTitle: 'मेरा डेटा हटाएँ',
    deleteSectionNote:
      'छोटे बैच में आपके सभी प्रोजेक्ट, नक़्शे के पेज, ज़मीन की फ़ोटो, निष्कर्ष, वर्ज़न, वॉइस नोट्स, दैनिक गिनती और चालू शेयर लिंक हटाकर पुष्टि करता है।',
    deleteMyDataBtn: 'मेरा डेटा हटाएँ',
    confirmDeleteAllBtn: 'हाँ, सब कुछ हटाएँ',
    deletingDataBtn: 'हटाया और जाँचा जा रहा है...',
    cancelDeleteBtn: 'रद्द करें',
    deleteVerifiedMsg: 'आपकी सभी फ़ाइलें, फ़ोटो, वर्ज़न और शेयर लिंक हटा दिए गए हैं (जाँच पूरी)।',
    deletePartialMsg:
      'आज की मुफ़्त डेटाबेस लिखने की सीमा के कारण सफ़ाई बीच में रुक गई — कुछ रिकॉर्ड बचे हैं जिन्हें कल हटाया जा सकता है।',
    shareReadOnlySubtitle: 'घर-मालिक द्वारा साझा की गई रीड-ओनली दूसरी राय रिपोर्ट',
    shareBackHomeLink: 'निर्माणसाथी होम खोलें',
    shareLoadingMsg: 'साझा की गई रिपोर्ट लोड हो रही है...',
    shareUnavailableTitle: 'शेयर लिंक उपलब्ध नहीं है',
    shareUnavailableBody:
      'यह शेयर लिंक मालिक द्वारा बंद कर दिया गया है, हटाया जा चुका है, या मौजूद ही नहीं था।',
    heroEyebrow: 'घर-खरीदारों के लिए स्वतंत्र नक़्शा समीक्षा',
    heroTitle: 'नींव रखने से पहले अपने घर के नक़्शे पर स्पष्ट, नियम-आधारित दूसरी राय पाएँ',
    heroSubtitle:
      'ठेकेदार का नक़्शा अपलोड करें, हर कमरे का माप स्वयं जाँचें और पुष्ट करें, स्थानीय नियम देखें, 3D में धूप समझें और बेहतर सवाल तैयार करें।',
    howItWorksHeading: 'निर्माणसाथी कैसे काम करता है',
    howItWorksSteps: [
      '1. प्रोजेक्ट और नक़्शा अपलोड — नया प्रोजेक्ट शुरू करें और ब्राउज़र में छोटे किए गए अधिकतम 6 PDF या फ़ोटो पन्ने जोड़ें।',
      '2. माप देखें और पुष्टि करें — AI कमरे, दरवाज़े, खिड़कियाँ और सीढ़ियाँ पढ़ता है; आपकी पुष्टि के बिना कोई जाँच नहीं चलती।',
      '3. नियम जाँच, साइट और सुधार — नियम धाराओं सहित रिपोर्ट देखें, ज़मीन की फ़ोटो/धूप संकेत जोड़ें और सुधार के नए वर्ज़न आज़माएँ।',
      '4. 3D दृश्य देखें और लिंक साझा करें — 3D मॉडल में दिन भर की परछाइयाँ देखें, प्रीव्यू वॉकथ्रू रिकॉर्ड करें या बंद किया जा सकने वाला शेयर लिंक भेजें।'
    ],
    labelsGuideHeading: 'हर परिणाम लेबल का मतलब',
    labelMustFixDesc: 'पुष्ट माप लिखित नियम से कम हैं — ठेकेदार से बदलाव के लिए पूछें।',
    labelAskEngineerDesc: 'छूटे हुए नंबर या ढाँचे का काम — सीधे अपने लाइसेंस प्राप्त इंजीनियर से पूछें।',
    labelLooksFineDesc: 'चुने गए नगर निगम के सहेजे गए नियम मानकों के अनुरूप दिखता है।',
    statusLimitsBtn: 'सेवा स्थिति और सीमाएँ',
    closeBtn: 'बंद करें',
    moreDetailsShowBtn: 'वैकल्पिक विवरण जोड़ें (प्लॉट माप, बजट, परिवार, बिल्डर नोट्स)',
    moreDetailsHideBtn: 'वैकल्पिक विवरण छिपाएँ',
    activeProjectChipPrefix: 'प्रोजेक्ट',
    stepNavLabels: [
      '1. प्रोजेक्ट और नक़्शा',
      '2. पठन और पुष्टि',
      '3. जाँच नतीजे',
      '4. साइट और धूप',
      '5. सुधार और वर्ज़न',
      '6. 3D और शेयर'
    ],
    stepUnlockHint: 'नतीजे, सुधार और 3D खोलने के लिए पहले चरण 2 में माप की पुष्टि करें।',
    stepBackBtn: '<- पीछे',
    stepNextBtn: 'अगले चरण पर जाएँ ->',
    stepStartNewBtn: 'प्रोजेक्ट सूची पर लौटें',
    siteTabPhotos: 'प्लॉट फ़ोटो, सवाल और धूप',
    siteTabVoice: 'लाइव वॉइस और कैमरा वॉक'
  },
  bn: {
    title: 'নির্মাণসাথী',
    tagline: 'আপনার বাড়ির নকশার ওপর একটি দ্বিতীয় মতামত',
    safetyLine:
      'এটি একটি দ্বিতীয় মতামত, অনুমোদন নয়। কাঠামোর সুরক্ষা ও অনুমোদনের দায়িত্ব আপনার লাইসেন্সপ্রাপ্ত ইঞ্জিনিয়ার এবং পৌরসভার।',
    consentHeading: 'কোনো কিছু আপলোড বা সংরক্ষণ করার আগে পড়ুন',
    consentPoints: [
      'আপনার আপলোড করা নকশা, জমির ছবি এবং কথা পড়ার জন্য Google AI-তে পাঠানো হয় (এবং Google AI না চললে Anthropic Claude বা লোকাল Ollama ব্যাকআপ ব্যবহার হয়)।',
      'যেহেতু সাইটটি Google-এর বিনামূল্যের টিয়ারে চলে, Google তাদের পরিষেবা উন্নত করতে পাঠানো তথ্য ব্যবহার করতে পারে।',
      'মুখের ছবি বা ব্যক্তিগত নম্বর থাকা কোনো নথি আপলোড করবেন না।',
      'আপনি এক বোতামে যেকোনো সময় আপনার সব ছবি, ফাইল এবং তথ্য মুছে ফেলতে পারেন।'
    ],
    consentCheckbox: 'আমি বুঝেছি এবং এগিয়ে যেতে চাই',
    consentContinueBtn: 'আমার প্রজেক্টে যান',
    reviewNoticeLink: 'সতর্কতা ও সম্মতি বার্তা আবার পড়ুন',
    projectsHeading: 'আমার প্রজেক্ট',
    refreshBtn: 'তালিকা রিফ্রেশ করুন',
    noProjectsYet: 'এখনও কোনো প্রজেক্ট নেই। শুরু করতে নিচে নতুন প্রজেক্ট তৈরি করুন।',
    newProjectHeading: 'নতুন প্রজেক্ট শুরু করুন',
    projectTitleLabel: 'প্রজেক্টের নাম',
    projectTitlePlaceholder: 'যেমন: সল্টলেক ২-তলা বাড়ি',
    cityLabel: 'শহর',
    uploadLocationLabel: 'এলাকা / অবস্থান (ঐচ্ছিক, AI ও এলাকার নিয়মের জন্য)',
    uploadLocationPlaceholder: 'যেমন: বেহালা, কলকাতা',
    plotSizeLabel: 'জমির মাপ (sq m)',
    floorsLabel: 'তলা',
    budgetLabel: 'বাজেট (₹, ঐচ্ছিক)',
    familySizeLabel: 'পরিবারের সদস্য',
    builderNotesLabel: 'বিল্ডারের নোট (ঐচ্ছিক)',
    builderNotesPlaceholder: 'বিল্ডার যা বলেছেন বা যা যাচাই করতে চান...',
    createProjectBtn: 'প্রজেক্ট তৈরি করুন',
    creatingBtn: 'সংরক্ষণ হচ্ছে...',
    activeProjectHeading: 'নির্বাচিত প্রজেক্ট',
    noActiveProject: 'বাঁদিক থেকে একটি প্রজেক্ট বাছুন বা তৈরি করুন।',
    unitSqM: 'sq m',
    unitFloors: 'তলা',
    statusHeading: 'সার্ভার অবস্থা ও বিনামূল্যের সীমা',
    serverStatus: 'সার্ভার অবস্থা',
    firebaseStatus: 'ডেটাবেস (Firestore)',
    geminiKeyStatus: 'সার্ভার Gemini কী',
    allowanceHeading: 'আপনার বিনামূল্যের দৈনিক সীমা',
    projectsUsedLabel: 'সংরক্ষিত প্রজেক্ট',
    planReadingsTodayLabel: 'আজ AI নকশা পঠন',
    voiceWalksTodayLabel: 'আজ লাইভ ভয়েস ওয়াক',
    ready: 'প্রস্তুত',
    notSet: 'Render / Firebase সেটআপ বাকি',
    nextStepNote:
      'প্রতি প্রজেক্টে সর্বোচ্চ ৬টি ছোট পাতা রাখা যায়। পাতা সংরক্ষণের পর নিচে AI দিয়ে পড়ান বা মাপ নিজে লিখুন।',
    titleRequiredErr: 'অনুগ্রহ করে আগে প্রজেক্টের নাম লিখুন।',
    uploadHeading: 'ফ্লোর প্ল্যান আপলোড করুন (PDF বা ছবি)',
    uploadPrompt: 'PDF বা ছবি বাছুন',
    uploadHelp:
      'প্রতি প্রজেক্টে সর্বোচ্চ ৬ পাতা। PDF পাতাগুলো ব্রাউজারে আলাদা হয়ে ছোট হবে।',
    processingPage: 'পাতা ছোট করা হচ্ছে',
    saveNotesBtn: 'অবস্থান ও বিল্ডারের নোট সংরক্ষণ করুন',
    notesSavedMsg: 'অবস্থান ও বিল্ডারের নোট সংরক্ষিত হয়েছে।',
    speakNoteBtn: 'বলে লিখুন',
    stopSpeakBtn: 'মাইক থামান',
    savedPagesHeading: 'আপলোড করা নকশার পাতা',
    noPagesYet: 'এখনও কোনো পাতা আপলোড হয়নি।',
    deletePageBtn: 'পাতা সরান',
    storageUsedLabel: 'বিনামূল্যের সীমার মধ্যে ব্যবহৃত জায়গা',
    localPreviewWarning:
      'এই লোকাল সার্ভারে ডেটাবেস যুক্ত নেই, তাই পাতাগুলো শুধু ব্রাউজারে ছোট করে দেখানো হচ্ছে (ক্লাউডে সংরক্ষণ হয়নি)।',
    tooManyPagesErr: 'এই PDF-এ বাকি থাকা সীমার চেয়ে বেশি পাতা আছে (সর্বোচ্চ ৬ পাতা)।',
    pageCapReachedMsg: 'এই প্রজেক্টের ৬ পাতার সীমা পূর্ণ হয়েছে।',
    readPlanHeading: 'নকশা পড়ুন এবং মাপ নিশ্চিত করুন',
    readPlanBtn: 'AI দিয়ে ফ্লোর প্ল্যান পড়ান',
    readingPlanBtn: 'নকশা পড়া হচ্ছে...',
    modelSelectLabel: 'বিনামূল্যের AI রিডার মডেল',
    overlayToggleShow: 'নকশার ওপর চিহ্ন দেখান',
    overlayToggleHide: 'নকশার ওপর চিহ্ন লুকান',
    draftUnconfirmedBanner:
      'অনিশ্চিত AI খসড়া — আগে কম-আস্থার ও না-পড়া মাপগুলো যাচাই করুন। আপনি নিশ্চিত না করা পর্যন্ত কোনো যাচাই চলবে না।',
    confirmedVersionBanner: 'মালিক নিশ্চিতকৃত সংস্করণ সংরক্ষিত হয়েছে। পরের সব যাচাই কেবল নিশ্চিত মাপ ব্যবহার করবে।',
    checksLockedNote: 'নিচে নিশ্চিত না করা পর্যন্ত ফলাফল, সংশোধন ও 3D বন্ধ থাকবে।',
    checksUnlockedNote: 'নিশ্চিত করা মাপ সংরক্ষিত হয়েছে এবং যাচাই, সংশোধন ও 3D-এর জন্য প্রস্তুত।',
    checkFirstHeading: 'আগে এই অস্পষ্ট বা না-পড়া বিষয়গুলো দেখুন',
    allClearAttentionNote: 'কোনো কম-আস্থার বিষয় নেই — তবুও মিটারে (m) মাপগুলো দেখে নিন।',
    northHeading: 'উত্তর দিক (North)',
    northUnknownLabel: 'অজানা — নকশার কোন দিক উত্তর তা বাছুন, বা কম্পাস ব্যবহার করুন',
    northBtnTop: 'উপর = উত্তর (0°)',
    northBtnRight: 'ডানদিক = উত্তর (90°)',
    northBtnBottom: 'নিচ = উত্তর (180°)',
    northBtnLeft: 'বাঁদিক = উত্তর (270°)',
    compassBtn: 'ডিভাইস কম্পাস ব্যবহার করুন',
    noCompassMsg: 'এই ব্রাউজারে লাইভ কম্পাস সেন্সর নেই — ওপরের দিক বোতাম ব্যবহার করুন।',
    plotSetbacksHeading: 'জমির মাপ ও চারপাশের ফাঁকা জায়গা (মিটার)',
    plotWidthLabel: 'জমির প্রস্থ (m)',
    plotDepthLabel: 'জমির গভীরতা (m)',
    plotAreaLabel: 'জমির ক্ষেত্রফল (sq m)',
    bldgHeightLabel: 'বাড়ির উচ্চতা (m)',
    frontSetbackLabel: 'সামনের ফাঁকা (m)',
    rearSetbackLabel: 'পেছনের ফাঁকা (m)',
    leftSetbackLabel: 'বাঁদিকের ফাঁকা (m)',
    rightSetbackLabel: 'ডানদিকের ফাঁকা (m)',
    roomsHeading: 'ঘরসমূহ (কম-আস্থার ঘর আগে)',
    addRoomBtn: '+ ঘর যোগ করুন',
    windowsHeading: 'জানালা (দেয়াল, খোলা দিক, মিটার)',
    addWindowBtn: '+ জানালা যোগ করুন',
    doorsHeading: 'দরজা (মিটার)',
    addDoorBtn: '+ দরজা যোগ করুন',
    stairsHeading: 'সিঁড়ি (মিটার)',
    addStairBtn: '+ সিঁড়ি যোগ করুন',
    removeItemBtn: 'সরান',
    confirmPlanBtn: 'মাপ নিশ্চিত করুন ও সংস্করণ সংরক্ষণ করুন',
    confirmingPlanBtn: 'সংস্করণ সংরক্ষণ হচ্ছে...',
    retryReadBtn: 'আবার AI দিয়ে পড়ান',
    versionsHeading: 'সংরক্ষিত অপরিবর্তনীয় নকশা সংস্করণ',
    confirmedOwnerBadge: 'মালিক নিশ্চিতকৃত',
    confHigh: 'উচ্চ আস্থা',
    confMedium: 'মাঝারি আস্থা',
    confLow: 'কম আস্থা',
    widthMLabel: 'প্রস্থ (m)',
    lengthMLabel: 'দৈর্ঘ্য (m)',
    areaSqMLabel: 'ক্ষেত্রফল (sq m)',
    heightMLabel: 'উচ্চতা (m)',
    wallSideLabel: 'দেয়ালের দিক',
    opensToLabel: 'কোথায় খোলে',
    riserMLabel: 'ধাপের উচ্চতা / রাইজার (m)',
    treadMLabel: 'ধাপের গভীরতা / ট্রেড (m)',
    compareNotesHeading: 'ঐচ্ছিক: নিজের হাতে লেখা নোটের সাথে তুলনা করুন',
    compareNotesPlaceholder: 'পাশাপাশি তুলনা করতে হাতে লেখা ঘর/জানালার মাপ এখানে দিন...',
    checksHeading: 'নকশার নিয়ম যাচাই (ছয়টি নির্দিষ্ট যাচাই)',
    checksLockedBanner:
      'ওপরে মাপ নিশ্চিত না করা পর্যন্ত নিয়ম যাচাই বন্ধ থাকবে। অনিশ্চিত AI সংখ্যা কখনোই যাচাই হয় না।',
    checksAreaLabel: 'ব্যবহৃত নিয়ম উৎস (knowledge/)',
    labelMustFix: 'সংশোধন প্রয়োজন (Must fix)',
    labelAskEngineer: 'ইঞ্জিনিয়ারকে জিজ্ঞাসা করুন (Ask engineer)',
    labelLooksFine: 'ঠিক আছে (Looks fine)',
    sourcePrefix: 'উৎস',
    builderQuestionPrefix: 'বিল্ডারকে জিজ্ঞাসার প্রশ্ন',
    manualEntryBtn: 'নিজে মাপ লিখুন',
    polishFindingsBtn: 'AI দিয়ে সহজ ভাষায় লিখুন',
    polishingFindingsBtn: 'সহজ ভাষায় লেখা হচ্ছে...',
    templateFallbackNotice:
      'আপনার নিশ্চিত মাপ ও নিয়মের উৎস থেকে তৈরি টেমপ্লেট ভাষা দেখানো হচ্ছে।',
    aiWordingNotice:
      'বিনামূল্যের Gemini Flash-Lite দিয়ে আপনার ভাষায় লেখা হয়েছে; সব মাপ ও উৎস অপরিবর্তিত আছে।',
    builderChecklistHeading: 'বিল্ডারকে জিজ্ঞাসার প্রশ্নতালিকা',
    copyQuestionsBtn: 'প্রশ্নগুলো কপি করুন',
    copiedQuestionsMsg: 'প্রশ্ন কপি হয়েছে!',
    siteStudyHeading: 'জমি / সাইট পর্যবেক্ষণ (ছবি, আশপাশ, বাতাস ও রোদ)',
    siteStudyIntro:
      'সর্বোচ্চ ৮টি জমির ছবি দিন (স্বয়ংক্রিয়ভাবে ১,০২৪ px-এ ছোট হবে), ৩টি ছোট প্রশ্নের উত্তর দিন, জায়গা ঠিক করুন এবং রোদ ও আঞ্চলিক বাতাসের ইঙ্গিত দেখুন। এখান থেকে জমির কোনো মাপ অনুমান করা হয় না।',
    sitePhotosHeading: 'জমির ছবি (প্রতি প্রজেক্টে সর্বোচ্চ ৮টি, max 1,024 px)',
    sitePhotosCapNote: 'ব্যবহৃত ছবি',
    sitePhotoSlotLabel: 'ছবির দিক / অংশ',
    uploadSitePhotoBtn: 'ছবি বেছে ছোট করে যোগ করুন',
    analyzeSitePhotosBtn: 'ছবি থেকে ইঙ্গিত দেখুন (বিনামূল্যের AI)',
    analyzingSitePhotosBtn: 'ছবি দেখা হচ্ছে...',
    siteQuickQuestionsHeading: 'তিনটি জরুরি সাইট প্রশ্ন',
    qMonsoonLabel: 'বর্ষাকালে কি জমির পাশে বৃষ্টির জল জমে থাকে?',
    qRoadNoisyLabel: 'সামনের রাস্তায় কি খুব আওয়াজ বা ভিড় থাকে?',
    qWindDirLabel: 'মূল বাতাস সাধারণত কোন দিক থেকে আসে?',
    yesOption: 'হ্যাঁ',
    noOption: 'না',
    notSureOption: 'নিশ্চিত নই',
    envNotesHeading: 'আশপাশের বাড়তি তথ্য ও নোট',
    envNotePlaceholder: 'যেমন: পশ্চিম দিকের দেয়ালে ড্যাম্প বা গেটের কাছে নিচু বৈদ্যুতিক তার...',
    mustCheckLabel: 'অবশ্যই যাচাই করুন (Must check — ফলাফলে পাকা দেখাবে)',
    addEnvNoteBtn: '+ সাইট নোট যোগ করুন',
    locationAirSunHeading: 'স্থান, সূর্যের গতিপথ ও আঞ্চলিক বাতাসের ইঙ্গিত',
    useMyLocationBtn: 'ডিভাইসের GPS লোকেশন ব্যবহার করুন',
    placeSearchLabel: 'শহর বা এলাকার নাম খুঁজুন',
    placeSearchPlaceholder: 'যেমন: Salt Lake Kolkata',
    findPlaceBtn: 'স্থান খুঁজুন',
    editLatLabel: 'অক্ষাংশ / Latitude (deg)',
    editLngLabel: 'দ্রাঘিমাংশ / Longitude (deg)',
    applyLocationBtn: 'স্থান ও সূর্যপথ আপডেট করুন',
    fetchAirHintBtn: 'আঞ্চলিক বাতাসের ইঙ্গিত দেখুন (দিনে ১ বার)',
    fetchingAirHintBtn: 'Open-Meteo থেকে তথ্য আনা হচ্ছে...',
    airDailyCapReached: 'এই প্রজেক্টের আজকের আঞ্চলিক বাতাসের ইঙ্গিত (দিনে ১টি) আগেই সংরক্ষিত হয়েছে।',
    airUnavailableMsg: 'বাতাসের তথ্য এখন পাওয়া যাচ্ছে না।',
    airDisclaimerText: 'আঞ্চলিক ইঙ্গিত, আপনার প্লটের মাপ নয়।',
    airCreditLabel: 'বাতাসের তথ্য: Open-Meteo',
    sunPathHeading: 'আজকের সূর্যের গতিপথ (SunCalc)',
    saveSiteStudyBtn: 'সাইট তথ্য সংরক্ষণ করুন ও ফলাফলে ইঙ্গিত যোগ করুন',
    savingSiteStudyBtn: 'সাইট তথ্য সংরক্ষণ হচ্ছে...',
    siteStudySavedMsg: 'সাইট তথ্য সংরক্ষিত হয়েছে এবং আপনার ছবি ও উত্তর থেকে ইঙ্গিত হিসেবে ফলাফলে যোগ হয়েছে।',
    siteHintsHeading: 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত',
    voiceWalkHeading: 'লাইভ ভয়েস ওয়াক (Gemini Live — EN / HI / BN)',
    voiceWalkIntro:
      'ভয়েস ও ক্যামেরা দিয়ে এক ধাপ করে জমির অবস্থা দেখান (~২ মিনিটের ভিডিও অংশ নিজে থেকেই আবার যুক্ত হয়)। AI চাবি সব সময় সার্ভারে থাকে।',
    voiceWalkQuotaLabel: 'আজকের ভয়েস ওয়াক',
    startVoiceWalkBtn: 'লাইভ ভয়েস ওয়াক শুরু করুন',
    connectingVoiceWalkBtn: 'লাইভ ভয়েস যুক্ত হচ্ছে...',
    stopVoiceWalkBtn: 'ভয়েস ওয়াক থামান',
    switchToTypedBtn: 'এই ধাপ থেকেই টাইপ ফর্মে যান',
    voiceNextStepBtn: 'পরের ধাপ',
    voiceSnapPhotoBtn: 'এই দিকের ছবি তুলুন',
    voiceRetakeBanner: 'AI জানিয়েছে ছবিটি ঝাপসা বা অন্ধকার — আবার স্থির হয়ে দেখান।',
    voiceReconnectingMsg: 'অসমাপ্ত ধাপ থেকে লাইভ ওয়াক আবার যুক্ত হচ্ছে...',
    voiceSaveNoteBtn: 'শেষ উত্তর নোটে রাখুন',
    voiceNotesHeading: 'সংরক্ষিত ভয়েস ওয়াক নোট',
    voiceFallbackPrefix: 'এই ধাপে টাইপ ফর্ম খোলা হয়েছে:',
    voiceCapReachedMsg: 'আজকের বিনামূল্যের ভয়েস ওয়াক সীমা (দিনে ৩টি) শেষ হয়েছে — ঠিক এই ধাপে টাইপ ফর্ম খোলা হলো।',
    fixesHeading: 'প্রস্তাবিত সমাধান ও অপরিবর্তনীয় সংস্করণ',
    fixesIntro:
      'প্রতিটি সাধারণ সমাধান গ্রহণ করলে একটি নতুন সংস্করণ তৈরি হয়, মূল v1 চিরকাল অপরিবর্তিত থাকে এবং সব ছয়টি যাচাই আবার চলে।',
    fixesLockedBanner: 'সমাধানের প্রস্তাব দেখতে হলে আগে ওপরের মাপ নিশ্চিত করুন।',
    polishProposalsBtn: 'কারণ সহজ ভাষায় লিখুন (বিনামূল্যের AI)',
    polishingProposalsBtn: 'সহজ ভাষায় লেখা হচ্ছে...',
    acceptFixBtn: 'সমাধান মানুন ও নতুন সংস্করণ রাখুন',
    rejectFixBtn: 'বাতিল করুন',
    fixRejectedBadge: 'বাতিল করা হয়েছে — মাপ অপরিবর্তিত',
    talkToEngineerBadge: 'ইঞ্জিনিয়ারের সাথে কথা বলুন',
    noProposalsClearMsg: 'এই সংস্করণে জানালা বা সিঁড়ির কোনো স্বয়ংক্রিয় পরিবর্তনের দরকার নেই।',
    allChecksReranMsg: 'নতুন সংস্করণে সব ছয়টি যাচাই স্বয়ংক্রিয়ভাবে আবার চলেছে',
    regressionAlertPrefix: 'নতুন যাচাই সতর্কতা দেখা দিয়েছে:',
    undoLastFixBtn: 'শেষ পরিবর্তন ফেরত নিন (Undo)',
    compareVersionsHeading: 'সংরক্ষিত সংস্করণ তালিকা ও পাশাপাশি তুলনা',
    compareBaseLabel: 'আগের সংস্করণ থেকে তুলনা',
    compareTargetLabel: 'নতুন সংস্করণ',
    compareNoDiffMsg: 'এই দুটি সংস্করণের মাপে কোনো পার্থক্য নেই।',
    originalKeptNote: 'মূল v1 ইতিহাসে চিরকাল অপরিবর্তিত থাকে।',
    viewer3dHeading: '3D মডেল, রোদ স্লাইডার ও প্রিভিউ ওয়াকথ্রু',
    viewer3dIntro:
      'এই 3D ঘর কেবল আপনার নিশ্চিত করা মাপ থেকে তৈরি (দেয়াল, মেঝে, দরজা/জানালার কাটা অংশ ও নিয়ম/নকশার উচ্চতা — AI দিয়ে আঁকা নয়)।',
    viewer3dLockedBanner: '3D মডেল দেখতে হলে আগে ওপরের মাপ নিশ্চিত করুন।',
    viewer3dBeforeBtn: 'আগে (মূল v1)',
    viewer3dAfterBtn: 'পরে (বর্তমান)',
    viewer3dRoomsCount: 'ঘর',
    viewer3dDoorsCount: 'দরজা',
    viewer3dWindowsCount: 'জানালা',
    viewer3dHeightLabel: 'তলার উচ্চতা',
    sunSliderLabel: 'রোদের সময় স্লাইডার',
    viewer3dResetViewBtn: '3D দৃশ্য রিসেট করুন',
    walkthroughNotice: 'preview walkthrough (নিশ্চিত নকশা থেকে তৈরি ক্যামেরা পথ — AI ভিডিও নয়)',
    recordWalkthroughBtn: 'প্রিভিউ ওয়াকথ্রু রেকর্ড করুন (~১৫ সেকেন্ড)',
    recordingWalkthroughBtn: 'প্রিভিউ ওয়াকথ্রু রেকর্ড হচ্ছে (~15s)...',
    downloadWalkthroughBtn: 'ওয়াকথ্রু ভিডিও ডাউনলোড করুন',
    unsupportedRecordingMsg:
      'এই ব্রাউজারে 3D ক্যানভাস থেকে সরাসরি ভিডিও রেকর্ড করা যায় না (যেমন কিছু মোবাইল ব্রাউজারে captureStream থাকে না) — তবুও ওপরের 3D দৃশ্য কাজ করে।',
    shareDeleteHeading: 'রিপোর্ট শেয়ার করুন ও আমার ডেটা মুছুন',
    shareDeleteIntro:
      'পরিবার, ঠিকাদার বা ইঞ্জিনিয়ারের জন্য সাইন-ইন ছাড়াই দেখার মতো রিড-অনলি লিঙ্ক তৈরি করুন, যেকোনো সময় বন্ধ করুন, বা আপনার সব সংরক্ষিত ডেটা চিরতরে মুছে ফেলুন।',
    shareSectionTitle: 'রিড-অনলি শেয়ার প্যাকেট',
    shareSectionNote:
      'আপনার নিশ্চিত করা মাপ, উৎসসহ ফলাফল, ঠিকাদারকে জিজ্ঞাসা করার প্রশ্ন, জমির ইঙ্গিত এবং 3D দৃশ্যের একটি কপি অজানা লিঙ্কে সংরক্ষণ করে।',
    shareLockedNote: 'শেয়ার লিঙ্ক তৈরি করার আগে ওপরে আপনার মাপ নিশ্চিত করুন।',
    createShareBtn: 'শেয়ার লিঙ্ক তৈরি করুন',
    turnOffShareBtn: 'শেয়ারিং বন্ধ করুন',
    turnOnShareBtn: 'শেয়ারিং আবার চালু করুন',
    shareActiveBadge: 'লিঙ্ক চালু আছে (সাইন-ইন লাগবে না)',
    shareOffBadge: 'শেয়ারিং বন্ধ করা হয়েছে',
    copyShareBtn: 'শেয়ার লিঙ্ক কপি করুন',
    shareCopiedMsg: 'লিঙ্ক কপি হয়েছে!',
    deleteSectionTitle: 'আমার ডেটা মুছুন',
    deleteSectionNote:
      'ছোট ব্যাচে আপনার সব প্রজেক্ট, নকশার পাতা, জমির ছবি, ফলাফল, ভার্সন, ভয়েস নোট, দৈনিক গণনা এবং চালু শেয়ার লিঙ্ক মুছে যাচাই করে।',
    deleteMyDataBtn: 'আমার ডেটা মুছুন',
    confirmDeleteAllBtn: 'হ্যাঁ, সবকিছু মুছে ফেলুন',
    deletingDataBtn: 'মুছে ফেলা ও যাচাই হচ্ছে...',
    cancelDeleteBtn: 'বাতিল করুন',
    deleteVerifiedMsg: 'আপনার সব ফাইল, ছবি, ভার্সন এবং শেয়ার লিঙ্ক মুছে গেছে (যাচাই সম্পন্ন)।',
    deletePartialMsg:
      'আজকের ফ্রি ডেটাবেস লেখার সীমা পূর্ণ হওয়ায় পরিষ্কার করা মাঝপথে থেমেছে — কিছু রেকর্ড বাকি আছে যা আগামীকাল মুছে ফেলা যাবে।',
    shareReadOnlySubtitle: 'বাড়ির মালিকের শেয়ার করা রিড-অনলি দ্বিতীয় মতামত রিপোর্ট',
    shareBackHomeLink: 'নির্মাণসাথী হোম খুলুন',
    shareLoadingMsg: 'শেয়ার করা রিপোর্ট লোড হচ্ছে...',
    shareUnavailableTitle: 'শেয়ার লিঙ্ক পাওয়া যাচ্ছে না',
    shareUnavailableBody:
      'এই শেয়ার লিঙ্কটি মালিক বন্ধ করেছেন, মুছে ফেলেছেন, অথবা এটি কখনোই ছিল না।',
    heroEyebrow: 'বাড়ি-ক্রেতাদের জন্য নিরপেক্ষ নকশা পর্যালোচনা',
    heroTitle: 'ইঁট গাঁথার আগেই আপনার বাড়ির নকশার ওপর স্পষ্ট, নিয়ম-ভিত্তিক দ্বিতীয় মতামত নিন',
    heroSubtitle:
      'ঠিকাদারের দেওয়া নকশা আপলোড করুন, প্রতিটি ঘরের মাপ নিজে যাচাই ও নিশ্চিত করুন, স্থানীয় নিয়ম দেখুন, 3D-তে রোদ-ছায়া বুঝুন এবং সঠিক প্রশ্ন তৈরি রাখুন।',
    howItWorksHeading: 'নির্মাণসাথী কীভাবে কাজ করে',
    howItWorksSteps: [
      '১. প্রজেক্ট ও নকশা আপলোড — একটি প্রজেক্ট শুরু করুন এবং ব্রাউজারেই ছোট করে সর্বোচ্চ ৬টি PDF বা ছবির পাতা যোগ করুন।',
      '২. মাপ দেখে নিশ্চিত করুন — AI ঘর, দরজা, জানালা ও সিঁড়ি পড়ে দেয়; আপনার নিশ্চিত করা ছাড়া কোনো যাচাই চলে না।',
      '৩. নিয়ম যাচাই, সাইট ও সংশোধন — পৌরসভার ধারা উল্লেখসহ ফলাফল দেখুন, জমির ছবি ও রোদ/বাতাসের ইঙ্গিত যোগ করুন এবং সংশোধিত ভার্সন দেখুন।',
      '৪. 3D দৃশ্য দেখুন ও লিঙ্ক শেয়ার করুন — 3D মডেলে দিনের ছায়া পরীক্ষা করুন, প্রিভিউ ওয়াকথ্রু রেকর্ড করুন বা যেকোনো সময় বন্ধ করার মতো শেয়ার লিঙ্ক পাঠান।'
    ],
    labelsGuideHeading: 'প্রতিটি ফলাফল লেবেলের অর্থ',
    labelMustFixDesc: 'নিশ্চিত করা মাপ লিখিত নিয়মের চেয়ে কম — ঠিকাদারের সাথে বদল নিয়ে কথা বলুন।',
    labelAskEngineerDesc: 'বাদ পড়া সংখ্যা বা কাঠামোর অংশ — সরাসরি লাইসেন্সপ্রাপ্ত ইঞ্জিনিয়ারের সাথে যাচাই করুন।',
    labelLooksFineDesc: 'আপনার বাছাই করা পৌরসভার সংরক্ষিত লিখিত নিয়মের মানের মধ্যে রয়েছে।',
    statusLimitsBtn: 'সার্ভার অবস্থা ও সীমা',
    closeBtn: 'বন্ধ করুন',
    moreDetailsShowBtn: 'ঐচ্ছিক তথ্য যোগ করুন (জমির মাপ, বাজেট, পরিবার, নোট)',
    moreDetailsHideBtn: 'ঐচ্ছিক তথ্য লুকান',
    activeProjectChipPrefix: 'প্রজেক্ট',
    stepNavLabels: [
      '১. প্রজেক্ট ও নকশা',
      '২. পঠন ও নিশ্চিতকরণ',
      '৩. যাচাই ফলাফল',
      '৪. জমি ও সূর্য',
      '৫. সংশোধন ও ভার্সন',
      '৬. 3D ও শেয়ার'
    ],
    stepUnlockHint: 'ফলাফল, সংশোধন এবং 3D খুলতে আগে ধাপ ২-এ মাপ নিশ্চিত করুন।',
    stepBackBtn: '<- পেছনে',
    stepNextBtn: 'পরবর্তী ধাপে যান ->',
    stepStartNewBtn: 'প্রজেক্ট তালিকায় ফিরুন',
    siteTabPhotos: 'জমির ছবি, প্রশ্ন ও সূর্যপথ',
    siteTabVoice: 'লাইভ ভয়েস ও ক্যামেরা ওয়াক'
  }
};
