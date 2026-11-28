import type { Lang } from '../../contract/types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** Returns true if browser speech dictation is available. */
export function supportsSpeechDictation(): boolean {
  return getSpeechCtor() !== null;
}

/** Maps app language to BCP-47 locale for browser speech dictation. */
export function speechLocaleForLang(lang: Lang): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'bn') return 'bn-IN';
  return 'en-IN';
}

/** Starts a single-utterance dictation session and invokes callbacks with the transcript or error. */
export function startNoteDictation(
  lang: Lang,
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  onDone: () => void
): () => void {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    onError('Voice dictation is not supported in this browser.');
    onDone();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = speechLocaleForLang(lang);
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const pieces: string[] = [];
    for (let i = 0; i < event.results.length; i += 1) {
      const part = event.results[i]?.[0]?.transcript;
      if (part) pieces.push(part.trim());
    }
    if (pieces.length > 0) {
      onTranscript(pieces.join(' '));
    }
  };

  recognition.onerror = (ev) => {
    onError(ev?.error ? `Microphone note error: ${ev.error}` : 'Microphone note could not be captured.');
  };

  recognition.onend = () => {
    onDone();
  };

  recognition.start();
  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore if already stopped
    }
  };
}
