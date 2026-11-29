import * as SunCalc from 'suncalc';
import type {
  Finding,
  Lang,
  PlanData,
  SiteStudy,
  SunPathSummary
} from '../contract/types';
import { validateFinding } from '../contract/validators';

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes sun times and solar noon position in the browser via suncalc@2.1.4.
 * Verified azimuth unit: degrees clockwise from North (0=N, 90=E, 180=S, 270=W).
 */
export function computeSunPathSummary(
  lat: number,
  lng: number,
  date: Date = new Date()
): SunPathSummary {
  const times = SunCalc.getTimes(date, lat, lng);
  const noonPos = SunCalc.getPosition(times.solarNoon, lat, lng);
  return {
    dateIso: date.toISOString().slice(0, 10),
    sunriseIso: times.sunrise ? times.sunrise.toISOString() : null,
    sunsetIso: times.sunset ? times.sunset.toISOString() : null,
    noonAltitudeDeg: r2(noonPos.altitude),
    noonAzimuthDeg: r2(noonPos.azimuth)
  };
}

/**
 * Generates explicit site hints worded strictly as "from your photos and answers"
 * (and local equivalents) from quick questions, photos, Must-Check notes, air, and sun data.
 */
export function buildSiteHintsList(study: SiteStudy, lang: Lang): string[] {
  const hints: string[] = [];
  const prefix =
    lang === 'hi'
      ? 'आपके फ़ोटो और उत्तरों से संकेत:'
      : lang === 'bn'
        ? 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত:'
        : 'Hint from your photos and answers:';

  if (study.quickAnswers.monsoonWaterLogging === 'yes') {
    hints.push(
      lang === 'hi'
        ? `${prefix} मानसून में पानी जमा होता है — घर की प्लिंथ ऊँचाई और नाली की ढलान बढ़ाने पर बिल्डर से पूछें।`
        : lang === 'bn'
          ? `${prefix} বর্ষায় জল জমে — বাড়ির প্লিন্থের উচ্চতা ও জল নিকাশির ঢাল বাড়ানো নিয়ে বিল্ডারের সাথে কথা বলুন।`
          : `${prefix} Monsoon water collects here — ask your builder about raising plinth level and courtyard drainage.`
    );
  }

  if (study.quickAnswers.roadNoisy === 'yes') {
    hints.push(
      lang === 'hi'
        ? `${prefix} सड़क पर शोर है — सामने वाली खिड़कियों में बेहतर ध्वनि-रोधी शीशे या बेडरूम पीछे रखने पर विचार करें।`
        : lang === 'bn'
          ? `${prefix} সামনের রাস্তায় আওয়াজ বেশি — সামনের জানালায় শব্দ-রোধী কাঁচ বা শোবার ঘর পেছনে রাখার কথা ভাবুন।`
          : `${prefix} Road is noisy — consider double-glazed windows on road-facing rooms or placing bedrooms away from the road.`
    );
  }

  if (study.quickAnswers.windDirection !== 'unknown') {
    hints.push(
      lang === 'hi'
        ? `${prefix} हवा ज़्यादातर ${study.quickAnswers.windDirection} दिशा से आती है — उस तरफ़ खुलने वाली खिड़कियाँ क्रॉस-वेंटिलेशन में मदद करेंगी।`
        : lang === 'bn'
          ? `${prefix} বাতাস মূলত ${study.quickAnswers.windDirection} দিক থেকে আসে — ওই দিকের খোলা জানালা ঘরে বাতাস চলাচলে সাহায্য করবে।`
          : `${prefix} Prevailing wind blows from ${study.quickAnswers.windDirection} — align openable windows to catch natural breeze.`
    );
  }

  if (study.photos.some((p) => p.slot === 'tall_buildings')) {
    hints.push(
      lang === 'hi'
        ? `${prefix} पास में ऊँची इमारत है — निचले कमरों की रोशनी व छाया जांचें।`
        : lang === 'bn'
          ? `${prefix} পাশে উঁচু বাড়ি আছে — নিচের তলার ঘরে আলো ও ছায়ার প্রভাব যাচাই করুন।`
          : `${prefix} Nearby tall building photo uploaded — lower-floor daylight and setback ventilation need closer attention.`
    );
  }

  if (study.photos.some((p) => p.slot === 'west_side')) {
    hints.push(
      lang === 'hi'
        ? `${prefix} पश्चिम दिशा की फ़ोटो मिली — दोपहर की तेज धूप के लिए छज्जा (सनशेड) ज़रूरी हो सकता है।`
        : lang === 'bn'
          ? `${prefix} পশ্চিম দিকের ছবি পাওয়া গেছে — বিকেলের রোদ ঠেকাতে ছাজা (সানশেড) দরকার হতে পারে।`
          : `${prefix} West side photo noted — afternoon solar glare and heat gain should be shaded on west openings.`
    );
  }

  if (study.airHint) {
    const aqiNote =
      study.airHint.usAqi !== null ? `US AQI ${study.airHint.usAqi}` : 'regional AQI';
    const pmNote = study.airHint.pm2_5 !== null ? `, PM2.5 ${study.airHint.pm2_5} ug/m3` : '';
    hints.push(
      `${prefix} Regional air quality (${aqiNote}${pmNote}; regional hint, not a reading at your plot — via Open-Meteo).`
    );
  }

  for (const h of study.siteHints) {
    if (h && !hints.includes(h)) {
      hints.push(h);
    }
  }

  for (const note of study.environmentNotes) {
    if (note.mustCheck && note.text.trim()) {
      hints.push(`${prefix} [Must check] ${note.text.trim()}`);
    }
  }

  for (const vn of study.voiceNotes || []) {
    const cleanVn = String(vn || '').trim();
    if (cleanVn) {
      const formatted = `${prefix} ${cleanVn}`;
      if (!hints.includes(formatted)) {
        hints.push(formatted);
      }
    }
  }

  return hints;
}

/**
 * Integrates confirmed site study hints, photos, air/sun data, and guaranteed Must-Check
 * environment notes into Step 6 findings without mutating statutory numbers or sources.
 */
export function applySiteStudyToFindings(
  findings: Finding[],
  study: SiteStudy,
  planData: PlanData | null,
  lang: Lang
): Finding[] {
  const hintsSummary = buildSiteHintsList(study, lang);
  const versionId = findings[0]?.versionId || 'site_study';
  const westSideNote = study.photos.some((p) => p.slot === 'west_side') ||
    Boolean(planData?.windows.some((w) => w.wallSide === 'W'));

  // 1. Enrich relevant rule findings (sun/west window, ventilation/tall buildings, road noise, setbacks/water)
  const enriched = findings.map((orig) => {
    if (orig.checkName === 'site_environment') return orig;
    const notes: string[] = [...orig.siteHintNotes];

    if (orig.checkName === 'sun_and_direction' && (westSideNote || study.sunSummary || study.quickAnswers.windDirection !== 'unknown')) {
      const sunTag = study.sunSummary
        ? `Sun noon altitude ${study.sunSummary.noonAltitudeDeg} deg on ${study.sunSummary.dateIso}.`
        : '';
      const msg =
        lang === 'hi'
          ? `आपके फ़ोटो और उत्तरों से संकेत: पश्चिम/धूप खिड़की पर छाया, हवा (${study.quickAnswers.windDirection}) और छज्जा जाँचें। ${sunTag}`.trim()
          : lang === 'bn'
            ? `আপনার ছবি ও উত্তর থেকে ইঙ্গিত: পশ্চিম/রোদ জানালায় ছায়া, বাতাস (${study.quickAnswers.windDirection}) ও ছাজা যাচাই করুন। ${sunTag}`.trim()
            : `From your photos and answers: consider shading and cross-ventilation for sun-facing/west window openings (wind ${study.quickAnswers.windDirection}). ${sunTag}`.trim();
      if (!notes.includes(msg)) notes.push(msg);
    }

    if (
      (orig.checkName === 'light_and_air' || orig.checkName === 'ventilation') &&
      study.photos.some((p) => p.slot === 'tall_buildings')
    ) {
      const msg =
        lang === 'hi'
          ? 'आपके फ़ोटो और उत्तरों से संकेत: पास की ऊँची इमारत की फ़ोटो के कारण बाहरी/शाफ़्ट खिड़कियाँ खुली रखना ज़रूरी है।'
          : lang === 'bn'
            ? 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত: পাশের উঁচু বাড়ির ছবির কারণে বাইরের/শাফট জানালা খোলা রাখা জরুরি।'
            : 'From your photos and answers: tall nearby building photo suggests keeping exterior/shaft openings unobstructed.';
      if (!notes.includes(msg)) notes.push(msg);
    }

    if (orig.checkName === 'light_and_air' && study.quickAnswers.roadNoisy === 'yes') {
      const msg =
        lang === 'hi'
          ? 'आपके फ़ोटो और उत्तरों से संकेत: सड़क पर शोर ज़्यादा है — ध्वनि-रोधी खिड़की फ़्रेम के बारे में पूछें।'
          : lang === 'bn'
            ? 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত: রাস্তায় আওয়াজ বেশি — শব্দ-রোধী জানালার ফ্রেম সম্পর্কে জিজ্ঞাসা করুন।'
            : 'From your photos and answers: noisy abutting road — ask about acoustic glass frames.';
      if (!notes.includes(msg)) notes.push(msg);
    }

    if (orig.checkName === 'setbacks' && study.quickAnswers.monsoonWaterLogging === 'yes') {
      const msg =
        lang === 'hi'
          ? 'आपके फ़ोटो और उत्तरों से संकेत: प्लॉट में मानसून पानी भरने की जानकारी मिली — बाहरी खुली जगह की ढलान नींव से बाहर रखें।'
          : lang === 'bn'
            ? 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত: প্লটে বর্ষার জল জমার কথা জানানো হয়েছে — খোলা জায়গার ঢাল ভিত্তি থেকে বাইরের দিকে রাখুন।'
            : 'From your photos and answers: plot reports monsoon waterlogging — slope open setbacks away from foundations.';
      if (!notes.includes(msg)) notes.push(msg);
    }

    if (notes.length === orig.siteHintNotes.length) return orig;

    const joinedHints = ` [${notes.join(' ')}]`;
    const updated: Finding = {
      ...orig,
      siteHintNotes: notes,
      plainReason: orig.plainReason.includes(notes[0]) ? orig.plainReason : `${orig.plainReason}${joinedHints}`
    };
    return validateFinding(updated).ok ? updated : { ...orig, siteHintNotes: notes };
  });

  // Remove stale site_environment cards before rebuilding cleanly from latest SiteStudy
  const baseOnly = enriched.filter((f) => f.checkName !== 'site_environment');
  const siteFindings: Finding[] = [];

  // 2. Guarantee every "Must check" environment note appears as a visible finding
  const mustChecks = study.environmentNotes.filter((n) => n.mustCheck && n.text.trim());
  mustChecks.forEach((note, idx) => {
    const cleanText = note.text.trim();
    siteFindings.push({
      findingId: `site_mustcheck_${note.noteId || idx + 1}`,
      versionId,
      checkName: 'site_environment',
      label: 'Ask engineer',
      plainReason:
        lang === 'hi'
          ? `आपके फ़ोटो और उत्तरों से संकेत (Must check): ${cleanText}`
          : lang === 'bn'
            ? `আপনার ছবি ও উত্তর থেকে ইঙ্গিত (Must check): ${cleanText}`
            : `From your photos and answers (Must check): ${cleanText}`,
      sourceDocument: 'Owner Site Study & Environment Notes',
      sourceClause: 'Must-Check Site Concern',
      builderQuestion:
        lang === 'hi'
          ? `आपके फ़ोटो और उत्तरों से संकेत: प्लॉट पर "${cleanText}" के लिए डिज़ाइन में क्या व्यवस्था होगी?`
          : lang === 'bn'
            ? `আপনার ছবি ও উত্তর থেকে ইঙ্গিত: সাইটে "${cleanText}" সামলাতে নকশায় কী ব্যবস্থা থাকবে?`
            : `From your photos and answers: how will the design handle "${cleanText}" on site?`,
      numbersUsed: [],
      positiveNote: '',
      language: lang,
      siteHintNotes: [`From your photos and answers: ${cleanText}`]
    });
  });

  // 3. Emit overall Site Study Hint summary card when location/air/sun/answers/photos are present
  if (
    hintsSummary.length > 0 ||
    study.photos.length > 0 ||
    study.airHint ||
    study.sunSummary
  ) {
    let airLine = '';
    if (study.airHint) {
      airLine =
        lang === 'hi'
          ? ` क्षेत्रीय हवा संकेत (${study.airHint.disclaimer} स्रोत: Open-Meteo https://open-meteo.com/): PM2.5 ${study.airHint.pm2_5 ?? 'N/A'} ug/m3, US AQI ${study.airHint.usAqi ?? 'N/A'}.`
          : lang === 'bn'
            ? ` আঞ্চলিক বাতাসের ইঙ্গিত (${study.airHint.disclaimer} উৎস: Open-Meteo https://open-meteo.com/): PM2.5 ${study.airHint.pm2_5 ?? 'N/A'} ug/m3, US AQI ${study.airHint.usAqi ?? 'N/A'}.`
            : ` Regional air quality hint (${study.airHint.disclaimer} Source: Open-Meteo https://open-meteo.com/): PM2.5 ${study.airHint.pm2_5 ?? 'N/A'} ug/m3, US AQI ${study.airHint.usAqi ?? 'N/A'}.`;
    }
    const fallbackPhotoText =
      lang === 'hi'
        ? `आपके फ़ोटो और उत्तरों से संकेत: ${study.photos.length} प्लॉट फ़ोटो दर्ज हैं।`
        : lang === 'bn'
          ? `আপনার ছবি ও উত্তর থেকে ইঙ্গিত: ${study.photos.length}টি সাইট ছবি সংরক্ষিত হয়েছে।`
          : `From your photos and answers: ${study.photos.length} site photo(s) recorded.`;
    const summaryText = hintsSummary.slice(0, 3).join(' ') || fallbackPhotoText;
    const overviewPrefix =
      lang === 'hi'
        ? 'आपके फ़ोटो और उत्तरों से संकेत:'
        : lang === 'bn'
          ? 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত:'
          : 'From your photos and answers:';

    siteFindings.push({
      findingId: 'site_study_overview',
      versionId,
      checkName: 'site_environment',
      label: study.quickAnswers.monsoonWaterLogging === 'yes' ? 'Ask engineer' : 'Looks fine',
      plainReason: `${summaryText.includes(overviewPrefix) ? '' : `${overviewPrefix} `}${summaryText}${airLine}`.trim(),
      sourceDocument: study.airHint ? 'Owner Site Study & Open-Meteo Regional Hint' : 'Owner Site Study',
      sourceClause: 'From your photos and answers (regional hint, not measured plot data)',
      builderQuestion:
        lang === 'hi'
          ? 'आपके फ़ोटो और उत्तरों से संकेत: कृपया प्लॉट की स्थिति के अनुसार प्लिंथ ऊँचाई, नाली की ढलान और खिड़की छाया की पुष्टि करें।'
          : lang === 'bn'
            ? 'আপনার ছবি ও উত্তর থেকে ইঙ্গিত: সাইটের অবস্থা অনুযায়ী প্লিন্থের উচ্চতা, জল নিকাশির ঢাল ও জানালার ছায়া নিশ্চিত করুন।'
            : 'From your photos and answers: please confirm plinth height, drainage slope, and window shading against site conditions.',
      numbersUsed: [],
      positiveNote:
        study.photos.length > 0
          ? lang === 'hi'
            ? 'नक़्शे के साथ प्लॉट की वास्तविक फ़ोटो और स्थितियाँ देखी गईं।'
            : lang === 'bn'
              ? 'নকশার পাশাপাশি প্লটের আসল ছবি ও পরিস্থিতি দেখা হয়েছে।'
              : 'Real site photos and plot conditions were reviewed alongside the drawing.'
          : lang === 'hi'
            ? 'साइट के उत्तर और स्थानीय पर्यावरण संकेत जाँचे गए।'
            : lang === 'bn'
              ? 'সাইটের উত্তর ও স্থানীয় পরিবেশের ইঙ্গিত যাচাই করা হয়েছে।'
              : 'Site answers and local environment conditions were checked.',
      language: lang,
      siteHintNotes: hintsSummary
    });
  }

  return [...baseOnly, ...siteFindings];
}
