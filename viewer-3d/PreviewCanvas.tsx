import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildDay0TestRoom,
  pickSupportedVideoMimeType,
  supportsCanvasRecording
} from './previewScene';

export interface PreviewCanvasProps {
  walkthroughLabel: string;
  recordLabel: string;
  recordingLabel: string;
  downloadLabel: string;
  unsupportedMessage: string;
}

export interface RecordedClipInfo {
  url: string;
  mimeType: string;
  bytes: number;
  extension: string;
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  walkthroughLabel,
  recordLabel,
  recordingLabel,
  downloadLabel,
  unsupportedMessage
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canRecord, setCanRecord] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [clip, setClip] = useState<RecordedClipInfo | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setCanRecord(supportsCanvasRecording(canvas));

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);

    const camera = new THREE.PerspectiveCamera(50, 4 / 3, 0.1, 100);
    const ambient = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.4);
    sun.position.set(6, 8, 5);
    sun.castShadow = true;
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: 0xd1fae5 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const room = buildDay0TestRoom();
    scene.add(room);

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth || 320;
      const h = Math.round((w * 3) / 4);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const start = performance.now();
    const renderLoop = (now: number) => {
      const t = (now - start) * 0.0005;
      camera.position.set(Math.sin(t) * 6.5, 3.2, Math.cos(t) * 6.5);
      camera.lookAt(0, 1.2, 0);
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (clip?.url) {
        URL.revokeObjectURL(clip.url);
      }
    };
  }, [clip]);

  const handleRecord = () => {
    const canvas = canvasRef.current;
    if (!canvas || !supportsCanvasRecording(canvas)) {
      setRecordError(unsupportedMessage);
      return;
    }
    setRecordError(null);

    try {
      const mimeType = pickSupportedVideoMimeType();
      const stream = canvas.captureStream(30);
      const chunks: BlobPart[] = [];
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: finalMime });
        const url = URL.createObjectURL(blob);
        const extension = finalMime.includes('mp4') ? 'mp4' : 'webm';
        setClip((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return { url, mimeType: finalMime, bytes: blob.size, extension };
        });
        setIsRecording(false);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.onerror = () => {
        setRecordError('MediaRecorder encountered an error while capturing the canvas.');
        setIsRecording(false);
      };

      setIsRecording(true);
      recorder.start(250);
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 4000);
    } catch (err) {
      setRecordError(err instanceof Error ? err.message : 'Recording failed to start.');
      setIsRecording(false);
    }
  };

  return (
    <div>
      <p className="muted" style={{ margin: '0 0 6px 0' }}>
        <strong>{walkthroughLabel}</strong>
      </p>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} data-testid="three-preview-canvas" />
      </div>

      {canRecord ? (
        <button
          type="button"
          className="btn"
          onClick={handleRecord}
          disabled={isRecording}
          data-testid="record-walkthrough-btn"
        >
          {isRecording ? recordingLabel : recordLabel}
        </button>
      ) : (
        <div className="error-box" data-testid="unsupported-recording-note">
          {unsupportedMessage}
        </div>
      )}

      {recordError && <div className="error-box">{recordError}</div>}

      {clip && (
        <div style={{ marginTop: 10 }} data-testid="recorded-video-result">
          <p className="muted" style={{ margin: '0 0 4px 0' }}>
            {clip.mimeType} — {(clip.bytes / 1024).toFixed(1)} KB
          </p>
          <video className="preview-video" src={clip.url} controls playsInline />
          <a
            className="download-link"
            href={clip.url}
            download={`nirmansathi-preview-walkthrough.${clip.extension}`}
          >
            {downloadLabel}
          </a>
        </div>
      )}
    </div>
  );
};
