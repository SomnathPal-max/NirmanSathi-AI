import type { CheckName, Finding, FindingLabel, Lang } from '../contract/types';
import { validateFinding } from '../contract/validators';

export interface PositiveStrengthSummary {
  headline: string;
  highlights: string[];
}

const CHECK_INTRO: Record<Lang, Record<CheckName, string>> = {
  en: {
    room_size: 'Room space check',
    light_and_air: 'Daylight and air opening check',
    ventilation: 'Kitchen and bathroom ventilation check',
    stairs: 'Staircase dimension check',
    setbacks: 'Open boundary setback check',
    sun_and_direction: 'Sun and orientation hint',
    structure: 'Structural engineering scope',
    site_environment: 'Site study environment check'
  },
  hi: {
    room_size: 'कमरे के आकार की जाँच',
    light_and_air: 'रोशनी और हवा (खिड़की) की जाँच',
    ventilation: 'बाथरूम और रसोई वेंटिलेशन जाँच',
    stairs: 'सीढ़ी के माप की जाँच',
    setbacks: 'ज़मीन के चारों ओर खुली जगह (सेटबैक) की जाँच',
    sun_and_direction: 'धूप और दिशा सुझाव',
    structure: 'ढाँचे की मज़बूती (स्ट्रक्चरल इंजीनियर क्षेत्र)',
    site_environment: 'ज़मीन और आस-पास के वातावरण की जाँच'
  },
  bn: {
    room_size: 'ঘরের মাপের যাচাই',
    light_and_air: 'আলো ও বাতাস (জানালা) যাচাই',
    ventilation: 'বাথরুম ও রান্নাঘরের ভেন্টিলেশন যাচাই',
    stairs: 'সিঁড়ির মাপের যাচাই',
    setbacks: 'সীমানার ফাঁকা জায়গা (সেটব্যাক) যাচাই',
    sun_and_direction: 'রোদ ও দিকনির্দেশ পরামর্শ',
    structure: 'কাঠামোর শক্তি (স্ট্রাকচারাল ইঞ্জিনিয়ারের বিষয়)',
    site_environment: 'জমির ও আশপাশের পরিবেশ যাচাই'
  }
};

const LABEL_TONE_PREFIX: Record<Lang, Record<FindingLabel, string>> = {
  en: {
    'Must fix': 'Worth discussing with your builder before finalizing:',
    'Ask engineer': 'Needs missing numbers or a licensed engineer review:',
    'Looks fine': 'In line with the written rule:'
  },
  hi: {
    'Must fix': 'नक़्शा अंतिम करने से पहले बिल्डर से सुधार पर बात करें:',
    'Ask engineer': 'अधूरे माप या लाइसेंस प्राप्त इंजीनियर से जाँच आवश्यक है:',
    'Looks fine': 'लिखित नियम के अनुसार ठीक दिखता है:'
  },
  bn: {
    'Must fix': 'নকশা চূড়ান্ত করার আগে বিল্ডারের সাথে সংশোধন নিয়ে কথা বলুন:',
    'Ask engineer': 'বাকি মাপ বা লাইসেন্সপ্রাপ্ত ইঞ্জিনিয়ারের যাচাই প্রয়োজন:',
    'Looks fine': 'লিখিত নিয়ম অনুযায়ী ঠিক আছে:'
  }
};

function formatMeasurementsLine(finding: Finding): string {
  if (finding.numbersUsed.length === 0) return '';
  return finding.numbersUsed
    .map((m) => `${m.value} ${m.unit}`)
    .join(', ');
}

function localizedQuestionFraming(finding: Finding, lang: Lang): string {
  if (lang === 'en') return finding.builderQuestion;
  const nums = formatMeasurementsLine(finding);
  const numTag = nums ? ` (${nums})` : '';
  if (lang === 'hi') {
    if (finding.checkName === 'structure') {
      return 'कृपया नींव, कॉलम और बीम की ड्रॉइंग किसी लाइसेंस प्राप्त स्ट्रक्चरल इंजीनियर से बनवाकर जाँच करवाएँ।';
    }
    if (finding.label === 'Must fix') {
      return `क्या हम बिल्डर के साथ मिलकर इसे ${finding.sourceClause} के अनुसार सुधार सकते हैं${numTag}? (${finding.builderQuestion})`;
    }
    if (finding.label === 'Ask engineer') {
      return `कृपया बिल्डर या इंजीनियर से इस बिंदु के पक्के माप लें${numTag}: ${finding.builderQuestion}`;
    }
    return `निर्माण के समय कृपया यह पक्का करें${numTag}: ${finding.builderQuestion}`;
  }

  // Bengali
  if (finding.checkName === 'structure') {
    return 'ভিত্তি, কলাম ও বিমের নকশা অনুগ্রহ করে একজন লাইসেন্সপ্রাপ্ত স্ট্রাকচারাল ইঞ্জিনিয়ারকে দিয়ে যাচাই করিয়ে নিন।';
  }
  if (finding.label === 'Must fix') {
    return `বিল্ডারের সাথে কথা বলে এটি কি ${finding.sourceClause} অনুযায়ী পরিবর্তন করা যায়${numTag}? (${finding.builderQuestion})`;
  }
  if (finding.label === 'Ask engineer') {
    return `অনুগ্রহ করে বিল্ডার বা ইঞ্জিনিয়ারের কাছ থেকে এর সঠিক মাপ জেনে নিন${numTag}: ${finding.builderQuestion}`;
  }
  return `কাজের সময় অনুগ্রহ করে এটি নিশ্চিত করবেন${numTag}: ${finding.builderQuestion}`;
}

/**
 * Formats deterministic rule findings into complete localized four-part template findings
 * while keeping exact measurements, units, label, and source intact (template fallback).
 */
export function formatFindingsWithTemplate(findings: Finding[], lang: Lang): Finding[] {
  return findings.map((f) => {
    const intro = CHECK_INTRO[lang][f.checkName];
    const tone = LABEL_TONE_PREFIX[lang][f.label];
    const nums = formatMeasurementsLine(f);

    let plainReason = f.plainReason;
    if (lang === 'hi' || lang === 'bn') {
      const numsNote = nums ? ` [${nums}]` : '';
      plainReason = `${intro} — ${tone} ${f.plainReason}${numsNote}`;
    }

    const builderQuestion = localizedQuestionFraming(f, lang);
    const positiveNote =
      f.positiveNote ||
      (f.label === 'Looks fine'
        ? lang === 'hi'
          ? `${intro} सही दिशा में है।`
          : lang === 'bn'
            ? `${intro} সঠিক অবস্থায় আছে।`
            : `${intro} meets the checked rule.`
        : '');

    const out: Finding = {
      ...f,
      plainReason,
      builderQuestion,
      positiveNote,
      language: lang
    };

    const checked = validateFinding(out);
    if (!checked.ok) {
      // Safe deterministic English baseline guarantees numbers + source + zero banned words
      return { ...f, language: lang };
    }
    return out;
  });
}

/** Builds one plain positive summary telling the homeowner what their plan already does well. */
export function summarizePlanStrengths(findings: Finding[], lang: Lang): PositiveStrengthSummary {
  const passed = findings.filter((f) => f.label === 'Looks fine');
  const highlights = passed
    .map((f) => f.positiveNote || f.plainReason)
    .filter(Boolean)
    .slice(0, 4);

  if (lang === 'hi') {
    return {
      headline:
        passed.length > 0
          ? `आपके नक़्शे की अच्छी बातें (${passed.length} जाँच ठीक दिखीं)`
          : 'यह जाँच आपके नक़्शे को बेहतर बनाने के लिए एक दूसरी राय है।',
      highlights:
        highlights.length > 0
          ? highlights
          : ['माप की पुष्टि करने से आप निर्माण से पहले ही सही सवाल पूछ पा रहे हैं।']
    };
  }

  if (lang === 'bn') {
    return {
      headline:
        passed.length > 0
          ? `আপনার নকশার ভালো দিকসমূহ (${passed.length}টি যাচাই ঠিক আছে)`
          : 'এই দ্বিতীয় মতামত নির্মাণ শুরুর আগেই নকশা ভালো করতে সাহায্য করে।',
      highlights:
        highlights.length > 0
          ? highlights
          : ['মাপ নিশ্চিত করায় কাজ শুরুর আগেই বিল্ডারকে সঠিক প্রশ্ন করা সম্ভব হচ্ছে।']
    };
  }

  return {
    headline:
      passed.length > 0
        ? `What your plan already does well (${passed.length} checks look fine)`
        : 'Confirming your measurements gives a clear checklist before building starts.',
    highlights:
      highlights.length > 0
        ? highlights
        : ['Reviewing rooms and openings early helps prevent costly on-site rework.']
  };
}

/** Collects actionable builder questions ordered by priority (Must fix -> Ask engineer -> Looks fine). */
export function collectBuilderQuestions(findings: Finding[]): Array<{
  findingId: string;
  label: FindingLabel;
  source: string;
  question: string;
}> {
  const rank: Record<FindingLabel, number> = {
    'Must fix': 0,
    'Ask engineer': 1,
    'Looks fine': 2
  };
  return [...findings]
    .sort((a, b) => rank[a.label] - rank[b.label])
    .map((f) => ({
      findingId: f.findingId,
      label: f.label,
      source: `${f.sourceDocument} — ${f.sourceClause}`,
      question: f.builderQuestion
    }));
}
