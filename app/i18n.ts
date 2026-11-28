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
    pageCapReachedMsg: 'You have reached the 6-page limit for this project. Remove a page to upload another.'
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
    pageCapReachedMsg: 'इस प्रोजेक्ट की 6 पन्नों की सीमा पूरी हो गई है।'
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
    pageCapReachedMsg: 'এই প্রজেক্টের ৬ পাতার সীমা পূর্ণ হয়েছে।'
  }
};
