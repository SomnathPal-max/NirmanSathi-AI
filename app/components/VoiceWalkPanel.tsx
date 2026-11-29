import React, { useEffect, useRef, useState } from 'react';
import type { Lang, SitePhotoSlot } from '../../contract/types';
import {
  formatVoiceWalkNote,
  getLiveWalkStep,
  getNextLiveWalkStepId,
  LIVE_WALK_STEPS,
  type LiveWalkStepId
} from '../../rule-engine/liveWalk';
import type { Copy } from '../i18n';
import {
  connectGeminiLiveSession,
  floatTo16kPcmBase64,
  PcmPlayer24k,
  requestLiveVoiceToken,
  type LiveSessionConnection
} from '../lib/liveVoiceClient';

interface VoiceWalkPanelProps {
  t: Copy;
  lang: Lang;
  voiceWalksUsed: number;
  maxVoiceWalksPerDay: number;
  voiceNotes: string[];
  currentStepId: LiveWalkStepId;
  completedSteps: LiveWalkStepId[];
  onSelectStep: (stepId: LiveWalkStepId) => void;
  onMarkStepDone: (stepId: LiveWalkStepId) => void;
  onSaveVoiceNote: (formattedNote: string) => void;
  onRemoveVoiceNote: (idx: number) => void;
  onSnapSlotPhoto: (slot: SitePhotoSlot, file: File) => Promise<void>;
  onConsumeVoiceWalk: () => Promise<void>;
  onSwitchToTypedAtStep: (stepId: LiveWalkStepId, reason: string) => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'live' | 'reconnecting';

const RECONNECT_VIDEO_INTERVAL_MS = 105_000; // Reconnect cleanly before Gemini Live ~2-min video limit

/**
 * Step 8: Real Gemini 3.8 Live voice & camera walk with ephemeral token auth,
 * ~2-minute video auto-reconnect keeping unfinished step progress, retake prompts,
 * saved voice notes, and immediate switch-to-typed fallback on failure or cap.
 */
export function VoiceWalkPanel({
  t,
  lang,
  voiceWalksUsed,
  maxVoiceWalksPerDay,
  voiceNotes,
  currentStepId,
  completedSteps,
  onSelectStep,
  onMarkStepDone,
  onSaveVoiceNote,
  onRemoveVoiceNote,
  onSnapSlotPhoto,
  onConsumeVoiceWalk,
  onSwitchToTypedAtStep
}: VoiceWalkPanelProps) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcripts, setTranscripts] = useState<Array<{ who: 'AI' | 'You'; text: string }>>([]);
  const [retakeNeeded, setRetakeNeeded] = useState(false);
  const [reconnectCount, setReconnectCount] = useState(0);
  const [hasCameraStream, setHasCameraStream] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const connRef = useRef<LiveSessionConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playerRef = useRef<PcmPlayer24k | null>(null);
  const videoTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const resumptionHandleRef = useRef<string | null>(null);
  const stepRef = useRef<LiveWalkStepId>(currentStepId);
  const completedRef = useRef<LiveWalkStepId[]>(completedSteps);
  const statusRef = useRef<VoiceStatus>(status);

  useEffect(() => {
    stepRef.current = currentStepId;
  }, [currentStepId]);

  useEffect(() => {
    completedRef.current = completedSteps;
  }, [completedSteps]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const stopHardwareAndLoops = (keepMedia = false) => {
    if (videoTimerRef.current !== null) {
      window.clearInterval(videoTimerRef.current);
      videoTimerRef.current = null;
    }
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (connRef.current) {
      connRef.current.close();
      connRef.current = null;
    }
    if (!keepMedia) {
      if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
      if (playerRef.current) {
        playerRef.current.close();
        playerRef.current = null;
      }
      setHasCameraStream(false);
    }
  };

  useEffect(() => {
    if (hasCameraStream && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [hasCameraStream]);

  useEffect(() => {
    return () => {
      stopHardwareAndLoops(false);
    };
  }, []);

  const attachSession = async (isReconnect: boolean) => {
    setStatus(isReconnect ? 'reconnecting' : 'connecting');

    const tokRes = await requestLiveVoiceToken({
      language: lang,
      currentStepId: stepRef.current,
      completedSteps: completedRef.current
    });

    if (!tokRes.ok) {
      stopHardwareAndLoops(false);
      setStatus('idle');
      onSwitchToTypedAtStep(stepRef.current, tokRes.message);
      return;
    }

    if (!streamRef.current) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        stopHardwareAndLoops(false);
        setStatus('idle');
        onSwitchToTypedAtStep(
          stepRef.current,
          'Microphone/camera access is not available here — switched to the typed form at this step.'
        );
        return;
      }
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: { facingMode: 'environment' }
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        streamRef.current = stream;
        const hasVid = stream.getVideoTracks().length > 0;
        setHasCameraStream(hasVid);
        if (hasVid && videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      } catch {
        stopHardwareAndLoops(false);
        setStatus('idle');
        onSwitchToTypedAtStep(
          stepRef.current,
          'Microphone permission declined — switched immediately to the typed form at this exact step.'
        );
        return;
      }
    }

    if (!isReconnect) {
      await onConsumeVoiceWalk();
    }

    if (!playerRef.current) {
      playerRef.current = new PcmPlayer24k();
    }

    let reconnectingNow = false;
    const triggerSeamlessReconnect = () => {
      if (reconnectingNow || statusRef.current === 'idle') return;
      reconnectingNow = true;
      setReconnectCount((n) => n + 1);
      stopHardwareAndLoops(true);
      void attachSession(true);
    };

    try {
      const conn = await connectGeminiLiveSession({
        token: tokRes.token,
        model: tokRes.model,
        language: lang,
        currentStepId: stepRef.current,
        systemInstruction: tokRes.systemInstruction,
        resumptionHandle: resumptionHandleRef.current,
        onReady: () => {
          setStatus('live');
        },
        onAudioChunk: (pcm24k) => {
          playerRef.current?.enqueue(pcm24k);
        },
        onInterrupt: () => {
          playerRef.current?.clear();
        },
        onUserTranscript: (text) => {
          const clean = text.trim();
          if (!clean) return;
          setTranscripts((prev) => [...prev.slice(-15), { who: 'You', text: clean }]);
        },
        onModelTranscript: (text, isRetake) => {
          const clean = text.trim();
          if (!clean) return;
          if (isRetake) setRetakeNeeded(true);
          setTranscripts((prev) => [...prev.slice(-15), { who: 'AI', text: clean }]);
        },
        onResumptionHandle: (handle) => {
          resumptionHandleRef.current = handle;
        },
        onGoAway: () => {
          triggerSeamlessReconnect();
        },
        onFatalDisconnect: (reason) => {
          if (reconnectingNow) return;
          stopHardwareAndLoops(false);
          setStatus('idle');
          onSwitchToTypedAtStep(stepRef.current, reason);
        }
      });

      connRef.current = conn;
      setStatus('live');

      // Start 16 kHz mono PCM mic capture
      if (!audioCtxRef.current && streamRef.current) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(streamRef.current);
          const proc = ctx.createScriptProcessor(4096, 1, 1);
          proc.onaudioprocess = (ev) => {
            if (!connRef.current) return;
            const channel = ev.inputBuffer.getChannelData(0);
            const pcmB64 = floatTo16kPcmBase64(channel, ctx.sampleRate);
            connRef.current.sendAudioPcm(pcmB64);
          };
          src.connect(proc);
          proc.connect(ctx.destination);
          processorRef.current = proc;
        }
      }

      // Send camera video frames at <= 1 FPS
      if (streamRef.current?.getVideoTracks().length) {
        const canvas = document.createElement('canvas');
        videoTimerRef.current = window.setInterval(() => {
          const videoEl = videoRef.current;
          if (!videoEl || videoEl.readyState < 2 || !connRef.current) return;
          const scale = Math.min(1, 640 / Math.max(1, videoEl.videoWidth));
          canvas.width = Math.max(1, Math.round(videoEl.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(videoEl.videoHeight * scale));
          const ctx2d = canvas.getContext('2d');
          if (!ctx2d) return;
          ctx2d.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
          const jpegUrl = canvas.toDataURL('image/jpeg', 0.65);
          const b64 = jpegUrl.split(',')[1];
          if (b64) {
            connRef.current.sendVideoFrame(b64);
          }
        }, 1000);

        // Schedule proactive reconnect well before 2-minute camera video limit
        reconnectTimerRef.current = window.setTimeout(() => {
          triggerSeamlessReconnect();
        }, RECONNECT_VIDEO_INTERVAL_MS);
      }
    } catch {
      stopHardwareAndLoops(false);
      setStatus('idle');
      onSwitchToTypedAtStep(
        stepRef.current,
        'Live voice WebSocket could not connect — switched to typed form at this step.'
      );
    }
  };

  const handleStartWalk = () => {
    if (voiceWalksUsed >= maxVoiceWalksPerDay) {
      onSwitchToTypedAtStep(currentStepId, t.voiceCapReachedMsg);
      return;
    }
    setRetakeNeeded(false);
    void attachSession(false);
  };

  const handleStopWalk = () => {
    stopHardwareAndLoops(false);
    setStatus('idle');
  };

  const handleNextStep = () => {
    setRetakeNeeded(false);
    onMarkStepDone(currentStepId);
    const nextId = getNextLiveWalkStepId(currentStepId);
    if (nextId) {
      onSelectStep(nextId);
      const nextStep = getLiveWalkStep(nextId);
      connRef.current?.sendPromptText(
        `Moving to step #${nextStep.order} (${nextStep.id}): ${nextStep.prompt[lang]}`
      );
    } else {
      handleStopWalk();
    }
  };

  const handleSnapVideoPhoto = async () => {
    const stepDef = getLiveWalkStep(currentStepId);
    if (!stepDef.slot || !videoRef.current || videoRef.current.readyState < 2) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 1024;
    canvas.height = v.videoHeight || 768;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    ctx2d.drawImage(v, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.9));
    if (!blob) return;
    const file = new File([blob], `${stepDef.slot}.jpg`, { type: 'image/jpeg' });
    await onSnapSlotPhoto(stepDef.slot, file);
    setRetakeNeeded(false);
    onMarkStepDone(currentStepId);
  };

  const handleSaveLatestTranscriptAsNote = () => {
    const latestUserOrAi = [...transcripts].reverse().find((item) => item.text.trim().length > 3);
    if (!latestUserOrAi) return;
    const formatted = formatVoiceWalkNote(currentStepId, latestUserOrAi.text, lang);
    if (formatted) {
      onSaveVoiceNote(formatted);
    }
  };

  const activeStepDef = getLiveWalkStep(currentStepId);

  return (
    <div className="item-editor-card" style={{ background: '#eff6ff', borderColor: '#93c5fd', marginTop: 12 }} data-testid="step8-voice-walk-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <strong>{t.voiceWalkHeading}</strong>
          <div className="muted" style={{ fontSize: '0.86rem', marginTop: 2 }}>
            {t.voiceWalkIntro}
          </div>
        </div>
        <span className="badge" data-testid="voice-walk-quota-badge">
          {t.voiceWalkQuotaLabel}: {voiceWalksUsed} / {maxVoiceWalksPerDay}
        </span>
      </div>

      {/* Step progress strip across all 11 site-walk items */}
      <div className="site-chip-row" style={{ marginTop: 10 }} data-testid="voice-walk-steps-strip">
        {LIVE_WALK_STEPS.map((s) => {
          const isDone = completedSteps.includes(s.id);
          const isCurr = currentStepId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              className={`site-chip ${isCurr ? 'active' : ''}`}
              onClick={() => onSelectStep(s.id)}
              data-testid={`voice-step-pill-${s.id}`}
            >
              {isDone ? '✓ ' : `${s.order}. `}
              {s.label[lang]}
            </button>
          );
        })}
      </div>

      <div className="info-box" style={{ background: '#fff', marginTop: 10 }} data-testid="voice-current-prompt-box">
        <strong>
          #{activeStepDef.order} {activeStepDef.label[lang]}:
        </strong>{' '}
        {activeStepDef.prompt[lang]}
      </div>

      {retakeNeeded && (
        <div className="warning-box" data-testid="voice-retake-alert">
          {t.voiceRetakeBanner}
        </div>
      )}

      {status === 'reconnecting' && (
        <div className="info-box" data-testid="voice-reconnecting-banner">
          {t.voiceReconnectingMsg} (#{reconnectCount})
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {status === 'idle' ? (
          <button
            type="button"
            className="btn btn-inline"
            onClick={handleStartWalk}
            data-testid="start-voice-walk-btn"
          >
            {t.startVoiceWalkBtn}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-inline btn-secondary"
              onClick={handleStopWalk}
              data-testid="stop-voice-walk-btn"
            >
              {t.stopVoiceWalkBtn}
            </button>
            <button
              type="button"
              className="btn btn-inline"
              onClick={handleNextStep}
              data-testid="voice-next-step-btn"
            >
              {t.voiceNextStepBtn}
            </button>
            {hasCameraStream && activeStepDef.slot && (
              <button
                type="button"
                className="btn btn-inline"
                onClick={handleSnapVideoPhoto}
                data-testid="voice-snap-photo-btn"
              >
                {t.voiceSnapPhotoBtn}
              </button>
            )}
          </>
        )}

        <button
          type="button"
          className="btn btn-inline btn-secondary"
          onClick={() => {
            handleStopWalk();
            onSwitchToTypedAtStep(
              currentStepId,
              `${t.voiceFallbackPrefix} #${activeStepDef.order} (${activeStepDef.label[lang]})`
            );
          }}
          data-testid="switch-to-typed-btn"
        >
          {t.switchToTypedBtn}
        </button>
      </div>

      {hasCameraStream && (
        <div style={{ marginTop: 10 }}>
          <video
            ref={videoRef}
            muted
            playsInline
            style={{ width: '100%', maxWidth: 340, borderRadius: 8, background: '#0f172a' }}
            data-testid="voice-walk-video"
          />
        </div>
      )}

      {transcripts.length > 0 && (
        <div className="item-editor-card" style={{ background: '#fff' }} data-testid="voice-transcripts-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong>Live walk transcript</strong>
            <button
              type="button"
              className="btn btn-inline btn-secondary"
              onClick={handleSaveLatestTranscriptAsNote}
              data-testid="save-voice-note-btn"
            >
              {t.voiceSaveNoteBtn}
            </button>
          </div>
          <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: '0.88rem' }}>
            {transcripts.map((item, idx) => (
              <li key={idx}>
                <strong>{item.who}:</strong> {item.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {voiceNotes.length > 0 && (
        <div style={{ marginTop: 10 }} data-testid="saved-voice-notes-list">
          <strong style={{ fontSize: '0.88rem' }}>{t.voiceNotesHeading}:</strong>
          {voiceNotes.map((note, idx) => (
            <div key={idx} className="version-row" data-testid="saved-voice-note-row">
              <span>{note}</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => onRemoveVoiceNote(idx)}
              >
                {t.removeItemBtn}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
