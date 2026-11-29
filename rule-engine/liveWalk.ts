import type { Lang, SitePhotoSlot } from '../contract/types';
import { containsBannedWord } from '../contract/validators';

export type LiveWalkStepId = SitePhotoSlot | 'quick_questions';

export interface LiveWalkStepDef {
  id: LiveWalkStepId;
  order: number;
  slot: SitePhotoSlot | null;
  label: Record<Lang, string>;
  prompt: Record<Lang, string>;
}

export const LIVE_WALK_STEPS: LiveWalkStepDef[] = [
  {
    id: 'north_side',
    order: 1,
    slot: 'north_side',
    label: { en: 'North side', hi: 'उत्तर दिशा', bn: 'উত্তর দিক' },
    prompt: {
      en: 'Please point your camera toward the North side of your plot and hold steady.',
      hi: 'कृपया अपने प्लॉट के उत्तर हिस्से की तरफ़ कैमरा दिखाएँ।',
      bn: 'দয়া করে আপনার জমির উত্তর দিকের অংশে ক্যামেরা ধরুন।'
    }
  },
  {
    id: 'east_side',
    order: 2,
    slot: 'east_side',
    label: { en: 'East side', hi: 'पूर्व दिशा', bn: 'পূর্ব দিক' },
    prompt: {
      en: 'Now please show the East side of your plot.',
      hi: 'अब कृपया प्लॉट के पूर्व हिस्से को दिखाएँ।',
      bn: 'এবার আপনার জমির পূর্ব দিক দেখান।'
    }
  },
  {
    id: 'south_side',
    order: 3,
    slot: 'south_side',
    label: { en: 'South side', hi: 'दक्षिण दिशा', bn: 'দক্ষিণ দিক' },
    prompt: {
      en: 'Next, please show the South side of your plot.',
      hi: 'अब प्लॉट के दक्षिण हिस्से को दिखाएँ।',
      bn: 'এরপর জমির দক্ষিণ দিক দেখান।'
    }
  },
  {
    id: 'west_side',
    order: 4,
    slot: 'west_side',
    label: { en: 'West side', hi: 'पश्चिम दिशा', bn: 'পশ্চিম দিক' },
    prompt: {
      en: 'Please show the West side of your plot for afternoon sun check.',
      hi: 'दोपहर की धूप के लिए कृपया पश्चिम हिस्सा दिखाएँ।',
      bn: 'বিকেলের রোদ বোঝার জন্য পশ্চিম দিক দেখান।'
    }
  },
  {
    id: 'road',
    order: 5,
    slot: 'road',
    label: { en: 'Front road', hi: 'सामने की सड़क', bn: 'সামনের রাস্তা' },
    prompt: {
      en: 'Show the street or access road in front of your plot.',
      hi: 'कृपया प्लॉट के सामने वाली सड़क दिखाएँ।',
      bn: 'জমির সামনের রাস্তা বা গলি দেখান।'
    }
  },
  {
    id: 'neighbours',
    order: 6,
    slot: 'neighbours',
    label: { en: 'Neighbours', hi: 'पड़ोसी प्लॉट', bn: 'পাশের বাড়ি' },
    prompt: {
      en: 'Show the neighbouring houses or boundary walls beside your plot.',
      hi: 'आस-पास के पड़ोसी मकान या दीवारें दिखाएँ।',
      bn: 'পাশের বাড়ি বা সীমানা দেয়াল দেখান।'
    }
  },
  {
    id: 'tall_buildings',
    order: 7,
    slot: 'tall_buildings',
    label: { en: 'Tall buildings', hi: 'ऊँची इमारतें', bn: 'উঁচু বাড়ি' },
    prompt: {
      en: 'Point up briefly to any tall nearby buildings that might block sunlight.',
      hi: 'पास कोई ऊँची इमारत हो तो उसकी तरफ़ दिखाएँ।',
      bn: 'আশপাশে উঁচু বাড়ি থাকলে তা দেখান।'
    }
  },
  {
    id: 'trees',
    order: 8,
    slot: 'trees',
    label: { en: 'Trees / shade', hi: 'पेड़ / छाया', bn: 'গাছপালা' },
    prompt: {
      en: 'Show any large trees near the plot.',
      hi: 'प्लॉट के पास कोई बड़ा पेड़ हो तो दिखाएँ।',
      bn: 'প্লটের পাশে বড় গাছ থাকলে দেখান।'
    }
  },
  {
    id: 'monsoon_water_marks',
    order: 9,
    slot: 'monsoon_water_marks',
    label: { en: 'Water marks / drain', hi: 'पानी के निशान', bn: 'জল জমার দাগ' },
    prompt: {
      en: 'Show any rain water marks, damp spots, or ground drain slopes.',
      hi: 'बारिश के पानी या सीलन के निशान या नाली दिखाएँ।',
      bn: 'বর্ষার জল জমা বা ড্যাম্পের দাগ থাকলে দেখান।'
    }
  },
  {
    id: 'compass',
    order: 10,
    slot: 'compass',
    label: { en: 'Compass / North mark', hi: 'दिशा / कंपास', bn: 'দিক / কম্পাস' },
    prompt: {
      en: 'Confirm or show which way true North points from the road.',
      hi: 'कृपया बताएँ या दिखाएँ कि सड़क से उत्तर किस तरफ़ है।',
      bn: 'রাস্তা থেকে উত্তর দিক কোন দিকে তা জানান বা দেখান।'
    }
  },
  {
    id: 'quick_questions',
    order: 11,
    slot: null,
    label: { en: 'Three quick questions', hi: 'तीन त्वरित सवाल', bn: 'তিনটি জরুরি প্রশ্ন' },
    prompt: {
      en: 'Last step: does monsoon water collect here, is the road noisy, and which side does main wind come from?',
      hi: 'आख़िरी सवाल: क्या यहाँ मानसून में पानी भरता है, क्या सड़क पर शोर है, और हवा किस दिशा से आती है?',
      bn: 'শেষ ধাপ: বর্ষায় কি এখানে জল জমে, রাস্তায় কি আওয়াজ বেশি, আর মূল বাতাস কোন দিক থেকে আসে?'
    }
  }
];

export function getLiveWalkStep(stepId: LiveWalkStepId): LiveWalkStepDef {
  return LIVE_WALK_STEPS.find((s) => s.id === stepId) || LIVE_WALK_STEPS[0];
}

export function getNextLiveWalkStepId(stepId: LiveWalkStepId): LiveWalkStepId | null {
  const idx = LIVE_WALK_STEPS.findIndex((s) => s.id === stepId);
  if (idx < 0 || idx >= LIVE_WALK_STEPS.length - 1) return null;
  return LIVE_WALK_STEPS[idx + 1].id;
}

const LANG_GUIDANCE: Record<Lang, string> = {
  en: 'Speak in short, warm, plain English sentences.',
  hi: 'हमेशा आसान, रोज़मर्रा की हिन्दी (Devanagari) में छोटे वाक्यों में बोलें।',
  bn: 'সব সময় সহজ ও স্পষ্ট বাংলায় ছোট বাক্যে কথা বলুন।'
};

/** Builds compact grounded instructions for Gemini 3.8 Live walk sessions (no measurements/banned words). */
export function buildLiveWalkSystemInstruction(
  lang: Lang,
  currentStepId: LiveWalkStepId = 'north_side',
  completedSteps: LiveWalkStepId[] = []
): string {
  const stepDef = getLiveWalkStep(currentStepId);
  const doneStr = completedSteps.length > 0 ? completedSteps.join(', ') : 'none yet';

  return [
    'You are NirmanSathi, a polite site-walk voice helper guiding a homeowner around their residential house plot.',
    LANG_GUIDANCE[lang],
    'STRICT SAFETY & ACCURACY RULES:',
    '- Ask ONLY ONE short photo or question request per turn.',
    '- Follow the exact order: north_side, east_side, south_side, west_side, road, neighbours, tall_buildings, trees, monsoon_water_marks, compass, then quick_questions.',
    '- Look carefully at incoming camera frames. If a frame is too dark, blurry, blocked, or shaky, clearly say "Retake" and politely ask the owner to hold steady and show it again before moving on.',
    '- NEVER state or guess numeric lengths, widths, setbacks, heights, or municipal verdicts. Describe hints only as observations from their photos and answers.',
    '- NEVER use the words: approved, safe, compliant, certified, or accurate.',
    `RESUME STATE: Already captured steps: [${doneStr}]. Start/resume RIGHT NOW at step #${stepDef.order} (${stepDef.id}): "${stepDef.prompt[lang]}". Do not re-ask already completed steps.`
  ].join('\n');
}

/** Detects whether Gemini's live transcript asks the user to retake a dark/blurry view. */
export function detectRetakeRequest(text: string): boolean {
  const s = String(text || '').toLowerCase();
  if (!s.trim()) return false;
  return (
    s.includes('retake') ||
    s.includes('blurry') ||
    s.includes('too dark') ||
    s.includes('unclear') ||
    s.includes('hold steady') ||
    s.includes('धुंधल') ||
    s.includes('अंधेर') ||
    s.includes('साफ़ नहीं') ||
    s.includes('दोबारा दिखा') ||
    s.includes('ঝাপসা') ||
    s.includes('অন্ধকার') ||
    s.includes('অস্পষ্ট') ||
    s.includes('আবার দেখান')
  );
}

/** Formats a clean voice-walk observation note safe for Firestore SiteStudy.voiceNotes. */
export function formatVoiceWalkNote(
  stepId: LiveWalkStepId,
  rawText: string,
  lang: Lang
): string | null {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (clean.length < 3) return null;
  if (containsBannedWord(clean)) return null;
  const label = getLiveWalkStep(stepId).label[lang];
  return `[${label}] ${clean}`.slice(0, 240);
}
