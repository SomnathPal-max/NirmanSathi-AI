import {
  DEFAULT_PROJECT_LIMITS,
  type DailyUsageCounter,
  type Lang,
  type ProjectLimits
} from '../../contract/types';

export type ErrorKind =
  | 'gemini_busy'
  | 'gemini_daily'
  | 'firestore_daily'
  | 'owner_daily_limit'
  | 'project_cap'
  | 'voice_limit'
  | 'open_meteo'
  | 'server_restarted'
  | 'firebase_unconfigured'
  | 'unknown';

/** Returns YYYY-MM-DD in UTC for daily counter keys. */
export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Checks whether another project can be created under the configured free cap. */
export function canCreateProject(
  currentProjectCount: number,
  limits: ProjectLimits = DEFAULT_PROJECT_LIMITS
): boolean {
  return currentProjectCount < limits.maxProjects;
}

/** Checks whether the session still has daily allowance for an expensive AI step. */
export function canConsumeDailyStep(
  counter: DailyUsageCounter,
  step: 'plan_reading' | 'finding_words' | 'voice_walk',
  limits: ProjectLimits = DEFAULT_PROJECT_LIMITS
): boolean {
  if (step === 'plan_reading') {
    return counter.planReadingsUsed < limits.maxPlanReadingsPerDay;
  }
  if (step === 'voice_walk') {
    return counter.voiceWalksUsed < limits.maxVoiceWalksPerDay;
  }
  return counter.findingWordsUsed < limits.maxFindingWordCallsPerDay;
}

/** Classifies a backend or Firestore error into a clear owner-facing ErrorKind. */
export function classifyError(err: unknown): ErrorKind {
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
        ? err.toLowerCase()
        : '';

  if (msg.includes('resource-exhausted') || msg.includes('quota exceeded')) {
    return 'firestore_daily';
  }
  if (msg.includes('429') || msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'gemini_busy';
  }
  if (msg.includes('daily') && msg.includes('gemini')) {
    return 'gemini_daily';
  }
  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('econnreset')) {
    return 'server_restarted';
  }
  return 'unknown';
}

const MESSAGES: Record<ErrorKind, Record<Lang, string>> = {
  gemini_busy: {
    en: 'The AI helper is busy. Try again in about 2 minutes.',
    hi: 'AI सहायक अभी व्यस्त है। लगभग 2 मिनट बाद फिर प्रयास करें।',
    bn: 'AI সহায়ক এখন ব্যস্ত। প্রায় ২ মিনিট পরে আবার চেষ্টা করুন।'
  },
  gemini_daily: {
    en: "Today's free AI limit is used up. It refills around 1:00 pm India time (midnight Pacific).",
    hi: 'आज की मुफ़्त AI सीमा समाप्त हो गई है। यह भारतीय समय के अनुसार दोपहर करीब 1:00 बजे फिर से शुरू होगी।',
    bn: 'আজকের বিনামূল্যের AI সীমা শেষ হয়েছে। এটি ভারতীয় সময় দুপুর প্রায় ১:০০ টায় আবার শুরু হবে।'
  },
  firestore_daily: {
    en: "Today's free database limit is used up. It works again around 1:00 pm India time (midnight Pacific). Already loaded pages stay visible.",
    hi: 'आज की मुफ़्त डेटाबेस सीमा पूरी हो गई है। यह दोपहर करीब 1:00 बजे फिर काम करेगी। पहले से खुले पन्ने दिखते रहेंगे।',
    bn: 'আজকের বিনামূল্যের ডেটাবেস সীমা শেষ হয়েছে। দুপুর প্রায় ১:০০ টায় আবার কাজ করবে। খোলা পাতাগুলো দেখা যাবে।'
  },
  owner_daily_limit: {
    en: "You have used today's allowance for this step. It resets tomorrow.",
    hi: 'आपने इस चरण के लिए आज की सीमा उपयोग कर ली है। यह कल फिर खुलेगी।',
    bn: 'আপনি এই ধাপের আজকের সীমা ব্যবহার করে ফেলেছেন। আগামীকাল আবার শুরু হবে।'
  },
  project_cap: {
    en: 'You can keep up to 3 projects on the free plan. Open an existing project or delete an old one.',
    hi: 'मुफ़्त प्लान में आप अधिकतम 3 प्रोजेक्ट रख सकते हैं। पुराना प्रोजेक्ट खोलें या हटाएँ।',
    bn: 'বিনামূল্যের প্ল্যানে সর্বোচ্চ ৩টি প্রজেক্ট রাখা যায়। আগের প্রজেক্ট খুলুন বা মুছে ফেলুন।'
  },
  voice_limit: {
    en: 'Live voice is busy right now. Please use the typed form below instead.',
    hi: 'लाइव वॉइस अभी उपलब्ध नहीं है। कृपया नीचे दिए गए टाइप फ़ॉर्म का उपयोग करें।',
    bn: 'লাইভ ভয়েস এখন পাওয়া যাচ্ছে না। অনুগ্রহ করে নিচের টাইপ করা ফর্মটি ব্যবহার করুন।'
  },
  open_meteo: {
    en: 'Air hint unavailable right now. The rest of your site study continues normally.',
    hi: 'हवा की जानकारी अभी उपलब्ध नहीं है। साइट अध्ययन के बाकी हिस्से जारी हैं।',
    bn: 'বাতাসের তথ্য এখন পাওয়া যাচ্ছে না। সাইট যাচাইয়ের বাকি অংশ স্বাভাবিকভাবে চলবে।'
  },
  server_restarted: {
    en: 'The server restarted or woke up from sleep. Your saved data is untouched — please try again.',
    hi: 'सर्वर फिर से शुरू हुआ है। आपका सहेजा गया डेटा सुरक्षित है — कृपया फिर प्रयास करें।',
    bn: 'সার্ভার আবার চালু হয়েছে। আপনার সংরক্ষিত তথ্য অক্ষত আছে — অনুগ্রহ করে আবার চেষ্টা করুন।'
  },
  firebase_unconfigured: {
    en: 'Database is not configured on this server yet. Add Firebase environment settings or open the deployed site.',
    hi: 'इस सर्वर पर डेटाबेस अभी सेट नहीं है। Firebase सेटिंग्स जोड़ें या लाइव साइट खोलें।',
    bn: 'এই সার্ভারে ডেটাবেস এখনও সেট করা হয়নি। Firebase সেটিংস দিন বা লাইভ সাইট খুলুন।'
  },
  unknown: {
    en: 'Something went wrong while saving or loading. Please try again.',
    hi: 'सहेजते या लोड करते समय कुछ गड़बड़ हुई। कृपया फिर प्रयास करें।',
    bn: 'সংরক্ষণ বা লোড করার সময় সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
  }
};

/** Returns a plain-language, non-technical error or limit message in the owner's language. */
export function formatLimitOrErrorMessage(kind: ErrorKind, lang: Lang): string {
  return MESSAGES[kind][lang];
}
