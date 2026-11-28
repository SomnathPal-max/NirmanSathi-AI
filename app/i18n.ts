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
}

export const COPY: Record<Lang, Copy> = {
  en: {
    title: 'NirmanSathi',
    tagline: 'A second opinion on your house plan',
    safetyLine:
      'A second opinion, not an approval. Structural safety and approval stay with your licensed engineer and the city.',
    consentHeading: 'Before you upload or save anything',
    consentPoints: [
      'Your uploaded floor plan, site photos, and voice are sent to Google AI to be read.',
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
      'Step 3 (Upload PDF or photo, shrink in browser, save pages) is active. AI plan reading (Step 4) comes next.',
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
    checksLockedNote: 'Rule checks (Step 5) stay locked until you review and press Confirm below.',
    checksUnlockedNote: 'Confirmed measurements are saved as an immutable version ready for Step 5 checks.',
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
    copiedQuestionsMsg: 'Questions copied!'
  },
  hi: {
    title: 'निर्माणसाथी',
    tagline: 'आपके घर के नक़्शे पर एक दूसरी राय',
    safetyLine:
      'यह एक दूसरी राय है, मंज़ूरी नहीं। ढाँचे की मज़बूती और मंज़ूरी आपके लाइसेंस प्राप्त इंजीनियर और नगर निगम के पास रहती है।',
    consentHeading: 'कुछ भी भेजने या सहेजने से पहले पढ़ें',
    consentPoints: [
      'आपका नक़्शा, ज़मीन की फ़ोटो और आवाज़ पढ़ने के लिए Google AI को भेजे जाते हैं।',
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
      'चरण 3 (PDF या फ़ोटो अपलोड, ब्राउज़र में छोटा करना, सहेजना) सक्रिय है। अगला चरण AI पठन है।',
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
    checksLockedNote: 'नियम जाँच (चरण 5) तब तक बंद रहती है जब तक आप नीचे पुष्टि नहीं करते।',
    checksUnlockedNote: 'पुष्ट माप एक अपरिवर्तनीय संस्करण के रूप में सहेजे गए हैं और चरण 5 के लिए तैयार हैं।',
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
      'आपके पुष्ट माप और नियम स्रोतों से बनी प्रमाणित टेम्पलेट भाषा दिखाई जा रही है।',
    aiWordingNotice:
      'मुफ़्त Gemini Flash-Lite द्वारा आपकी भाषा में लिखा गया; सभी नंबर और नियम स्रोत ज्यों के त्यों हैं।',
    builderChecklistHeading: 'बिल्डर से पूछने के लिए सवाल सूची',
    copyQuestionsBtn: 'सवाल कॉपी करें',
    copiedQuestionsMsg: 'सवाल कॉपी हो गए!'
  },
  bn: {
    title: 'নির্মাণসাথী',
    tagline: 'আপনার বাড়ির নকশার ওপর একটি দ্বিতীয় মতামত',
    safetyLine:
      'এটি একটি দ্বিতীয় মতামত, অনুমোদন নয়। কাঠামোর সুরক্ষা ও অনুমোদনের দায়িত্ব আপনার লাইসেন্সপ্রাপ্ত ইঞ্জিনিয়ার এবং পৌরসভার।',
    consentHeading: 'কোনো কিছু আপলোড বা সংরক্ষণ করার আগে পড়ুন',
    consentPoints: [
      'আপনার আপলোড করা নকশা, জমির ছবি এবং কথা পড়ার জন্য Google AI-তে পাঠানো হয়।',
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
      'ধাপ ৩ (PDF বা ছবি আপলোড, ব্রাউজারে ছোট করা ও সংরক্ষণ) সক্রিয়। পরের ধাপে AI পঠন আসবে।',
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
    checksLockedNote: 'নিচে নিশ্চিত না করা পর্যন্ত নিয়ম যাচাই (ধাপ ৫) বন্ধ থাকবে।',
    checksUnlockedNote: 'নিশ্চিত করা মাপ অপরিবর্তনীয় সংস্করণ হিসেবে সংরক্ষিত হয়েছে এবং ধাপ ৫-এর জন্য প্রস্তুত।',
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
    copiedQuestionsMsg: 'প্রশ্ন কপি হয়েছে!'
  }
};
