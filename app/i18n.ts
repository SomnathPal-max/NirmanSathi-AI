export type Lang = 'en' | 'hi' | 'bn';

export interface Copy {
  title: string;
  subtitle: string;
  safetyLine: string;
  consentNote: string;
  d2Heading: string;
  serverStatus: string;
  firebaseStatus: string;
  geminiKeyStatus: string;
  configured: string;
  waitingSetup: string;
  notePlaceholder: string;
  saveAndReadBtn: string;
  savedRecordTitle: string;
  d7Heading: string;
  pickImageLabel: string;
  shrinkResult: string;
  saveImageBtn: string;
  readBackImgTitle: string;
  canvasHeading: string;
  previewWalkthroughLabel: string;
  recordBtn: string;
  recordingBtn: string;
  downloadVideo: string;
  unsupportedRecord: string;
  ok: string;
  notYet: string;
}

export const COPY: Record<Lang, Copy> = {
  en: {
    title: 'NirmanSathi',
    subtitle: 'Day 0 — Laptop Full-Screen Verification',
    safetyLine:
      'A second opinion, not an approval. Structural safety and approval stay with your licensed engineer and the city.',
    consentNote:
      'Free tier notice: plans, photos, and voice sent to Google AI may be used by Google to improve its products. Do not upload faces or personal ID numbers. You can delete everything with one button.',
    d2Heading: 'D2: Server & Database Smoke Test',
    serverStatus: 'Server health',
    firebaseStatus: 'Firebase config',
    geminiKeyStatus: 'Server Gemini key',
    configured: 'Ready',
    waitingSetup: 'Waiting for Render / Firebase setup',
    notePlaceholder: 'Type a short test note to save...',
    saveAndReadBtn: 'Save & Read 1 Firestore Record',
    savedRecordTitle: 'Read back from Firestore:',
    d7Heading: 'D7: Image Shrink Check',
    pickImageLabel: 'Choose a plan image or photo to shrink',
    shrinkResult: 'Shrunk result (1 MiB Firestore limit check)',
    saveImageBtn: 'Save shrunk image to Firestore & Read back',
    readBackImgTitle: 'Image read back from Firestore:',
    canvasHeading: 'D7: 3D Preview Walkthrough (Three.js)',
    previewWalkthroughLabel: 'preview walkthrough',
    recordBtn: 'Record 4s preview walkthrough',
    recordingBtn: 'Recording...',
    downloadVideo: 'Download walkthrough video',
    unsupportedRecord:
      'This browser does not support HTMLCanvasElement.captureStream() (for example iOS Safari). Recording is disabled here.',
    ok: 'Ready',
    notYet: 'Not set yet'
  },
  hi: {
    title: 'निर्माणसाथी',
    subtitle: 'दिन 0 — लैपटॉप फुल-स्क्रीन जाँच',
    safetyLine:
      'यह एक दूसरी राय है, मंज़ूरी नहीं। ढाँचे की मज़बूती और मंज़ूरी आपके लाइसेंस प्राप्त इंजीनियर और नगर निगम के पास रहती है।',
    consentNote:
      'मुफ़्त सेवा सूचना: Google AI को भेजे गए नक़्शे, फ़ोटो और आवाज़ Google अपने उत्पादों को बेहतर बनाने के लिए उपयोग कर सकता है। चेहरे या व्यक्तिगत नंबर न भेजें। आप एक बटन से सब हटा सकते हैं।',
    d2Heading: 'D2: सर्वर और डेटाबेस जाँच',
    serverStatus: 'सर्वर स्थिति',
    firebaseStatus: 'Firebase सेटअप',
    geminiKeyStatus: 'सर्वर Gemini कुंजी',
    configured: 'तैयार',
    waitingSetup: 'Render / Firebase सेटअप बाकी है',
    notePlaceholder: 'जाँच के लिए एक छोटा नोट लिखें...',
    saveAndReadBtn: 'Firestore में लिखें और वापस पढ़ें',
    savedRecordTitle: 'Firestore से पढ़ा गया:',
    d7Heading: 'D7: फ़ोटो छोटा करने की जाँच',
    pickImageLabel: 'छोटा करने के लिए नक़्शा या फ़ोटो चुनें',
    shrinkResult: 'छोटा किया गया आकार (1 MiB सीमा जाँच)',
    saveImageBtn: 'छोटा फ़ोटो Firestore में सहेजें और वापस पढ़ें',
    readBackImgTitle: 'Firestore से वापस पढ़ा गया फ़ोटो:',
    canvasHeading: 'D7: 3D प्रीव्यू वॉकथ्रू (Three.js)',
    previewWalkthroughLabel: 'प्रीव्यू वॉकथ्रू (preview walkthrough)',
    recordBtn: '4 सेकंड का प्रीव्यू वॉकथ्रू रिकॉर्ड करें',
    recordingBtn: 'रिकॉर्ड हो रहा है...',
    downloadVideo: 'वॉकथ्रू वीडियो डाउनलोड करें',
    unsupportedRecord:
      'यह ब्राउज़र HTMLCanvasElement.captureStream() का समर्थन नहीं करता (जैसे iOS Safari)। यहाँ रिकॉर्डिंग बंद है।',
    ok: 'तैयार',
    notYet: 'अभी सेट नहीं'
  },
  bn: {
    title: 'নির্মাণসাথী',
    subtitle: 'দিন ০ — ল্যাপটপ ফুল-স্ক্রিন যাচাই',
    safetyLine:
      'এটি একটি দ্বিতীয় মতামত, অনুমোদন নয়। কাঠামোর সুরক্ষা ও অনুমোদনের দায়িত্ব আপনার লাইসেন্সপ্রাপ্ত ইঞ্জিনিয়ার এবং পৌরসভার।',
    consentNote:
      'বিনামূল্যে ব্যবহারের তথ্য: Google AI-তে পাঠানো নকশা, ছবি ও কথা Google তাদের পরিষেবা উন্নত করতে ব্যবহার করতে পারে। মুখের ছবি বা ব্যক্তিগত নম্বর দেবেন না। এক বোতামে সব মুছে ফেলা যায়।',
    d2Heading: 'D2: সার্ভার ও ডেটাবেস যাচাই',
    serverStatus: 'সার্ভার অবস্থা',
    firebaseStatus: 'Firebase সেটআপ',
    geminiKeyStatus: 'সার্ভার Gemini কী',
    configured: 'প্রস্তুত',
    waitingSetup: 'Render / Firebase সেটআপ বাকি',
    notePlaceholder: 'পরীক্ষার জন্য ছোট নোট লিখুন...',
    saveAndReadBtn: 'Firestore-এ সংরক্ষণ ও পড়ুন',
    savedRecordTitle: 'Firestore থেকে পড়া হয়েছে:',
    d7Heading: 'D7: ছবি ছোট করার যাচাই',
    pickImageLabel: 'ছোট করার জন্য নকশা বা ছবি বাছুন',
    shrinkResult: 'ছোট করার ফল (1 MiB সীমা যাচাই)',
    saveImageBtn: 'ছোট ছবি Firestore-এ সংরক্ষণ ও পড়ুন',
    readBackImgTitle: 'Firestore থেকে ফিরে পাওয়া ছবি:',
    canvasHeading: 'D7: 3D প্রিভিউ ওয়াকথ্রু (Three.js)',
    previewWalkthroughLabel: 'প্রিভিউ ওয়াকথ্রু (preview walkthrough)',
    recordBtn: '৪ সেকেন্ডের প্রিভিউ ওয়াকথ্রু রেকর্ড করুন',
    recordingBtn: 'রেকর্ড হচ্ছে...',
    downloadVideo: 'ওয়াকথ্রু ভিডিও ডাউনলোড করুন',
    unsupportedRecord:
      'এই ব্রাউজার HTMLCanvasElement.captureStream() সমর্থন করে না (যেমন iOS Safari)। এখানে রেকর্ডিং বন্ধ আছে।',
    ok: 'প্রস্তুত',
    notYet: 'এখনও সেট করা হয়নি'
  }
};
