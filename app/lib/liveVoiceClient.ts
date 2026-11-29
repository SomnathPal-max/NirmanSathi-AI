import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from '@google/genai';
import type { Lang } from '../../contract/types';
import {
  detectRetakeRequest,
  getLiveWalkStep,
  type LiveWalkStepId
} from '../../rule-engine/liveWalk';

export interface LiveTokenResponseOk {
  ok: true;
  token: string;
  model: string;
  expireTime: string;
  systemInstruction: string;
}

export interface LiveTokenResponseErr {
  ok: false;
  statusCode?: number;
  errorKind: string;
  message: string;
}

export async function requestLiveVoiceToken(params: {
  language: Lang;
  currentStepId: LiveWalkStepId;
  completedSteps: LiveWalkStepId[];
}): Promise<LiveTokenResponseOk | LiveTokenResponseErr> {
  try {
    const res = await fetch('/api/live-voice/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        statusCode: res.status,
        errorKind: data?.errorKind || 'unknown',
        message: data?.message || 'Live voice unavailable right now.'
      };
    }
    return data as LiveTokenResponseOk;
  } catch {
    return {
      ok: false,
      errorKind: 'unknown',
      message: 'Could not reach server for live voice.'
    };
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Downsamples browser Float32 audio into 16 kHz 16-bit signed mono PCM base64. */
export function floatTo16kPcmBase64(samples: Float32Array, inputSampleRate: number): string {
  const targetRate = 16000;
  const ratio = inputSampleRate > 0 ? inputSampleRate / targetRate : 1;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const pcm = new Int16Array(outLength);

  for (let i = 0; i < outLength; i += 1) {
    const srcIdx = Math.min(samples.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, samples[srcIdx]));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return bytesToBase64(new Uint8Array(pcm.buffer));
}

/** Decodes 24 kHz 16-bit signed mono PCM base64 from Gemini Live into Float32 samples. */
export function pcm24kBase64ToFloat32(base64: string): Float32Array {
  const bytes = base64ToBytes(base64);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const int16 = view.getInt16(i * 2, true);
    out[i] = int16 / 32768;
  }
  return out;
}

/** Sequential 24 kHz Web Audio playback queue supporting immediate interruption clears. */
export class PcmPlayer24k {
  private ctx: AudioContext | null = null;
  private nextStartTime = 0;
  private sources: Set<AudioBufferSourceNode> = new Set();

  enqueue(base64Pcm: string): void {
    if (typeof window === 'undefined' || !base64Pcm) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx({ sampleRate: 24000 });
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const floats = pcm24kBase64ToFloat32(base64Pcm);
    if (floats.length === 0) return;

    const buf = this.ctx.createBuffer(1, floats.length, 24000);
    buf.getChannelData(0).set(floats);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.ctx.destination);

    const now = this.ctx.currentTime;
    const startAt = Math.max(now, this.nextStartTime);
    this.nextStartTime = startAt + buf.duration;

    this.sources.add(src);
    src.onended = () => {
      this.sources.delete(src);
    };
    src.start(startAt);
  }

  clear(): void {
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        // Ignore already-ended buffer
      }
    }
    this.sources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
  }

  close(): void {
    this.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export interface LiveSessionConnection {
  sendAudioPcm: (base64Pcm: string) => void;
  sendVideoFrame: (base64Jpeg: string) => void;
  sendPromptText: (text: string) => void;
  close: () => void;
}

export interface ConnectLiveWalkOptions {
  token: string;
  model: string;
  language: Lang;
  currentStepId: LiveWalkStepId;
  systemInstruction: string;
  resumptionHandle?: string | null;
  onReady: () => void;
  onAudioChunk: (base64Pcm24k: string) => void;
  onInterrupt: () => void;
  onUserTranscript: (text: string) => void;
  onModelTranscript: (text: string, isRetake: boolean) => void;
  onResumptionHandle: (handle: string) => void;
  onGoAway: () => void;
  onFatalDisconnect: (reason: string) => void;
}

/**
 * Connects directly to Gemini 3.8 Live WebSocket (`v1alpha`) using the server-minted
 * ephemeral token — never touching GEMINI_API_KEY in browser code.
 */
export async function connectGeminiLiveSession(
  opts: ConnectLiveWalkOptions
): Promise<LiveSessionConnection> {
  const ai = new GoogleGenAI({
    apiKey: opts.token,
    httpOptions: { apiVersion: 'v1alpha' }
  });

  let sessionRef: Session | null = null;
  let closedIntentionally = false;
  let setupDone = false;

  const session = await ai.live.connect({
    model: opts.model,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: { parts: [{ text: opts.systemInstruction }] },
      contextWindowCompression: { slidingWindow: {} },
      sessionResumption: opts.resumptionHandle ? { handle: opts.resumptionHandle } : {},
      inputAudioTranscription: {},
      outputAudioTranscription: {}
    },
    callbacks: {
      onmessage: (msg: LiveServerMessage) => {
        if (msg.setupComplete && !setupDone) {
          setupDone = true;
          opts.onReady();
          const stepPrompt = getLiveWalkStep(opts.currentStepId).prompt[opts.language];
          if (sessionRef) {
            sessionRef.sendRealtimeInput({ text: `Guide me now for step: ${stepPrompt}` });
          }
        }
        if (msg.sessionResumptionUpdate?.resumable && msg.sessionResumptionUpdate.newHandle) {
          opts.onResumptionHandle(msg.sessionResumptionUpdate.newHandle);
        }
        if (msg.goAway) {
          opts.onGoAway();
        }

        const sc = msg.serverContent;
        if (!sc) return;

        if (sc.interrupted) {
          opts.onInterrupt();
        }
        if (sc.modelTurn?.parts) {
          for (const part of sc.modelTurn.parts) {
            if (part.inlineData?.data) {
              opts.onAudioChunk(part.inlineData.data);
            }
          }
        }
        if (sc.inputTranscription?.text) {
          opts.onUserTranscript(sc.inputTranscription.text);
        }
        if (sc.outputTranscription?.text) {
          const txt = sc.outputTranscription.text;
          opts.onModelTranscript(txt, detectRetakeRequest(txt));
        }
      },
      onerror: () => {
        if (!closedIntentionally) {
          opts.onFatalDisconnect('Live voice connection interrupted.');
        }
      },
      onclose: () => {
        if (!closedIntentionally) {
          opts.onFatalDisconnect('Live voice session ended unexpectedly.');
        }
      }
    }
  });

  sessionRef = session;
  const stepPrompt = getLiveWalkStep(opts.currentStepId).prompt[opts.language];
  if (setupDone) {
    session.sendRealtimeInput({ text: `Guide me now for step: ${stepPrompt}` });
  }

  return {
    sendAudioPcm: (base64Pcm: string) => {
      if (!closedIntentionally && sessionRef) {
        sessionRef.sendRealtimeInput({
          audio: { data: base64Pcm, mimeType: 'audio/pcm;rate=16000' }
        });
      }
    },
    sendVideoFrame: (base64Jpeg: string) => {
      if (!closedIntentionally && sessionRef) {
        sessionRef.sendRealtimeInput({
          video: { data: base64Jpeg, mimeType: 'image/jpeg' }
        });
      }
    },
    sendPromptText: (text: string) => {
      if (!closedIntentionally && sessionRef) {
        sessionRef.sendRealtimeInput({ text });
      }
    },
    close: () => {
      closedIntentionally = true;
      try {
        sessionRef?.close();
      } catch {
        // ignore close errors
      }
      sessionRef = null;
    }
  };
}
