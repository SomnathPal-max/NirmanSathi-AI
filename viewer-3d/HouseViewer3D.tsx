import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Lang, PlanVersion } from '../contract/types';
import type { Copy } from '../app/i18n';
import { buildHouseSceneGroup, type HouseSceneSummary } from './houseModel';
import { pickSupportedVideoMimeType, supportsCanvasRecording } from './previewScene';
import { computeSceneSunState } from './sunLighting';

interface HouseViewer3DProps {
  t: Copy;
  lang: Lang;
  versions: PlanVersion[];
  knowledgeDefaultFloorHeightM: number | null;
  lat: number;
  lng: number;
  walkthroughDurationMs?: number;
}

interface RecordedWalkthroughClip {
  url: string;
  mimeType: string;
  bytes: number;
  extension: string;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  alpha: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * alpha,
    a[1] + (b[1] - a[1]) * alpha,
    a[2] + (b[2] - a[2]) * alpha
  ];
}

function interpolateWaypoints(
  waypoints: HouseSceneSummary['waypoints'],
  progress01: number
): { pos: [number, number, number]; lookAt: [number, number, number] } {
  if (waypoints.length === 0) {
    return { pos: [8, 5, 8], lookAt: [0, 1.2, 0] };
  }
  if (waypoints.length === 1) {
    return waypoints[0];
  }
  const scaled = Math.max(0, Math.min(0.9999, progress01)) * (waypoints.length - 1);
  const idx = Math.floor(scaled);
  const localT = scaled - idx;
  const cur = waypoints[idx];
  const nxt = waypoints[Math.min(waypoints.length - 1, idx + 1)];
  return {
    pos: lerp3(cur.pos, nxt.pos, localT),
    lookAt: lerp3(cur.lookAt, nxt.lookAt, localT)
  };
}

/**
 * Step 10: Interactive Three.js 3D house viewer strictly generated from confirmed PlanData,
 * featuring Before/After toggle (v1 vs current), real SunCalc time-of-day slider, and
 * 15-second canvas "preview walkthrough" video recorder with mobile compatibility check.
 */
export function HouseViewer3D({
  t,
  lang,
  versions,
  knowledgeDefaultFloorHeightM,
  lat,
  lng,
  walkthroughDurationMs = 15_000
}: HouseViewer3DProps) {
  const latestVersion = versions[0] || null;
  const originalVersion = versions[versions.length - 1] || null;

  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [minuteOfDay, setMinuteOfDay] = useState<number>(960); // 4:00 PM afternoon sun
  const [canRecord, setCanRecord] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isPlayingTour, setIsPlayingTour] = useState<boolean>(false);
  const [clip, setClip] = useState<RecordedWalkthroughClip | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneGroupHolderRef = useRef<THREE.Group | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const tourStateRef = useRef<{
    active: boolean;
    startedAt: number;
    durationMs: number;
    waypoints: HouseSceneSummary['waypoints'];
  }>({
    active: false,
    startedAt: 0,
    durationMs: walkthroughDurationMs,
    waypoints: []
  });
  const frameCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (versions.length <= 1) {
      setViewMode('after');
    }
  }, [versions.length]);

  const activeVersion =
    viewMode === 'before' && originalVersion ? originalVersion : latestVersion;

  const builtScene = useMemo(() => {
    if (!activeVersion || !activeVersion.confirmedByOwner) return null;
    return buildHouseSceneGroup(
      activeVersion.planData,
      lang,
      knowledgeDefaultFloorHeightM,
      true
    );
  }, [activeVersion, lang, knowledgeDefaultFloorHeightM]);

  const sunState = useMemo(
    () =>
      computeSceneSunState({
        minuteOfDay,
        lat,
        lng,
        northDirectionDeg: activeVersion?.planData.northDirectionDeg ?? 0
      }),
    [minuteOfDay, lat, lng, activeVersion?.planData.northDirectionDeg]
  );

  // Initialize Three.js WebGL context (offscreen GL blitted to 2D canvas for reliable captureStream)
  useEffect(() => {
    const displayCanvas = canvasRef.current;
    if (!displayCanvas || !activeVersion) return;

    setCanRecord(supportsCanvasRecording(displayCanvas));

    const ctx2d = displayCanvas.getContext('2d');
    const glCanvas = document.createElement('canvas');
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: glCanvas,
        antialias: true,
        preserveDrawingBuffer: true
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sunState.skyHex);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 150);
    camera.position.set(10, 7.5, 11);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, displayCanvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controlsRef.current = controls;

    const ambient = new THREE.AmbientLight(0xffffff, 0.62);
    scene.add(ambient);

    const sunLight = new THREE.DirectionalLight(sunState.lightHex, sunState.intensity);
    sunLight.position.set(...sunState.position);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -18;
    sunLight.shadow.camera.right = 18;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    scene.add(sunLight);
    sunLightRef.current = sunLight;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const holder = new THREE.Group();
    scene.add(holder);
    sceneGroupHolderRef.current = holder;

    const resize = () => {
      const parent = displayCanvas.parentElement;
      if (!parent) return;
      const rawW = parent.clientWidth || 720;
      const w = Math.max(480, rawW & ~1);
      const h = Math.max(320, Math.round((w * 9) / 16) & ~1);
      displayCanvas.width = w;
      displayCanvas.height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const loop = () => {
      const tour = tourStateRef.current;
      if (tour.active) {
        const elapsed = performance.now() - tour.startedAt;
        const progress = Math.min(1, elapsed / tour.durationMs);
        const pose = interpolateWaypoints(tour.waypoints, progress);
        camera.position.set(...pose.pos);
        camera.lookAt(...pose.lookAt);
        controls.target.set(...pose.lookAt);
        if (progress >= 1) {
          tour.active = false;
          setIsPlayingTour(false);
        }
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
      if (ctx2d) {
        ctx2d.drawImage(glCanvas, 0, 0, displayCanvas.width, displayCanvas.height);
      }
      frameCallbackRef.current?.();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      controls.dispose();
      renderer.dispose();
      sceneGroupHolderRef.current = null;
      sunLightRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [Boolean(activeVersion)]);

  // Update 3D house geometry strictly when confirmed version or UI language changes
  useEffect(() => {
    const holder = sceneGroupHolderRef.current;
    if (!holder || !builtScene) return;
    holder.clear();
    holder.add(builtScene.group);
    tourStateRef.current.waypoints = builtScene.summary.waypoints;

    if (cameraRef.current && controlsRef.current && !tourStateRef.current.active) {
      const c = builtScene.summary.center;
      controlsRef.current.target.set(c.x, c.y, c.z);
      controlsRef.current.update();
    }
  }, [builtScene]);

  // Update SunCalc light vector cleanly as Sun Slider moves
  useEffect(() => {
    if (sunLightRef.current) {
      sunLightRef.current.position.set(...sunState.position);
      sunLightRef.current.intensity = sunState.intensity;
      sunLightRef.current.color.setHex(sunState.lightHex);
    }
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(sunState.skyHex);
    }
  }, [sunState]);

  useEffect(() => {
    return () => {
      if (clip?.url) {
        URL.revokeObjectURL(clip.url);
      }
    };
  }, [clip]);

  const handleResetView = () => {
    if (!builtScene || !cameraRef.current || !controlsRef.current) return;
    tourStateRef.current.active = false;
    setIsPlayingTour(false);
    const { center, boundingWidthM, boundingDepthM } = builtScene.summary;
    const dist = Math.max(8, Math.max(boundingWidthM, boundingDepthM) * 1.15);
    cameraRef.current.position.set(center.x + dist * 0.75, Math.max(5.5, dist * 0.65), center.z + dist * 0.85);
    controlsRef.current.target.set(center.x, center.y, center.z);
    controlsRef.current.update();
  };

  const handleRecordWalkthrough = () => {
    const canvas = canvasRef.current;
    if (!canvas || !supportsCanvasRecording(canvas) || !builtScene) {
      setRecordError(t.unsupportedRecordingMsg);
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

      tourStateRef.current = {
        active: true,
        startedAt: performance.now(),
        durationMs: walkthroughDurationMs,
        waypoints: builtScene.summary.waypoints
      };
      setIsPlayingTour(true);
      setIsRecording(true);

      let stopRequested = false;
      const stopNow = () => {
        if (stopRequested || recorder.state === 'inactive') return;
        stopRequested = true;
        frameCallbackRef.current = null;
        tourStateRef.current.active = false;
        setIsPlayingTour(false);
        recorder.stop();
      };

      frameCallbackRef.current = () => {
        if (!tourStateRef.current.active) {
          stopNow();
        }
      };

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        frameCallbackRef.current = null;
        stream.getTracks().forEach((tr) => tr.stop());
        const finalMime = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: finalMime });
        setIsRecording(false);
        if (blob.size === 0) {
          setRecordError(t.unsupportedRecordingMsg);
          return;
        }
        const url = URL.createObjectURL(blob);
        const extension = finalMime.includes('mp4') ? 'mp4' : 'webm';
        setClip((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return { url, mimeType: finalMime, bytes: blob.size, extension };
        });
      };

      recorder.onerror = () => {
        frameCallbackRef.current = null;
        stream.getTracks().forEach((tr) => tr.stop());
        tourStateRef.current.active = false;
        setIsPlayingTour(false);
        setIsRecording(false);
        setRecordError(t.unsupportedRecordingMsg);
      };

      recorder.start(250);
      window.setTimeout(stopNow, walkthroughDurationMs + 800);
    } catch {
      frameCallbackRef.current = null;
      tourStateRef.current.active = false;
      setIsPlayingTour(false);
      setIsRecording(false);
      setRecordError(t.unsupportedRecordingMsg);
    }
  };

  return (
    <section className="card confirm-card" data-testid="step10-3d-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>{t.viewer3dHeading}</h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>{t.viewer3dIntro}</p>
        </div>

        {versions.length >= 2 && originalVersion && latestVersion && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} data-testid="viewer3d-before-after-toggle">
            <button
              type="button"
              className={`btn btn-inline ${viewMode === 'before' ? '' : 'btn-secondary'}`}
              onClick={() => setViewMode('before')}
              data-testid="viewer3d-btn-before"
            >
              {t.viewer3dBeforeBtn} (v{originalVersion.versionNumber})
            </button>
            <button
              type="button"
              className={`btn btn-inline ${viewMode === 'after' ? '' : 'btn-secondary'}`}
              onClick={() => setViewMode('after')}
              data-testid="viewer3d-btn-after"
            >
              {t.viewer3dAfterBtn} (v{latestVersion.versionNumber})
            </button>
          </div>
        )}
      </div>

      {!builtScene || !activeVersion ? (
        <div className="warning-box" data-testid="step10-locked-card">
          {t.viewer3dLockedBanner}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }} data-testid="viewer3d-counts-bar">
            <span className="badge badge-ok">
              {t.viewer3dRoomsCount}: {builtScene.summary.roomCount}
            </span>
            <span className="badge badge-ok">
              {t.viewer3dDoorsCount}: {builtScene.summary.doorCount}
            </span>
            <span className="badge badge-ok">
              {t.viewer3dWindowsCount}: {builtScene.summary.windowCount}
            </span>
            <span className="badge">
              {t.viewer3dHeightLabel}: {builtScene.summary.floorHeightUsedM} m
            </span>
            <span className="muted" style={{ fontSize: '0.88rem', alignSelf: 'center' }}>
              v{activeVersion.versionNumber} ({activeVersion.reason})
            </span>
          </div>

          <div
            className="item-editor-card"
            style={{ background: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}
          >
            <div style={{ flex: '1 1 340px' }}>
              <label className="field-label" style={{ marginTop: 0 }} htmlFor="sun-time-slider">
                {t.sunSliderLabel}: <strong>{sunState.timeLabel}</strong> ({sunState.altitudeDeg} deg alt, {sunState.azimuthDeg} deg az)
              </label>
              <input
                id="sun-time-slider"
                type="range"
                min={360}
                max={1110}
                step={15}
                value={minuteOfDay}
                onChange={(e) => setMinuteOfDay(Number(e.target.value))}
                style={{ width: '100%', marginTop: 6 }}
                data-testid="viewer3d-sun-slider"
              />
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-inline btn-secondary"
                onClick={handleResetView}
                data-testid="viewer3d-reset-btn"
              >
                {t.viewer3dResetViewBtn}
              </button>

              {canRecord ? (
                <button
                  type="button"
                  className="btn btn-inline"
                  disabled={isRecording}
                  onClick={handleRecordWalkthrough}
                  data-testid="record-walkthrough-btn"
                >
                  {isRecording ? t.recordingWalkthroughBtn : t.recordWalkthroughBtn}
                </button>
              ) : (
                <span className="muted" style={{ fontSize: '0.86rem' }} data-testid="recording-unsupported-note">
                  {t.unsupportedRecordingMsg}
                </span>
              )}
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            <div className="muted" style={{ fontSize: '0.86rem', marginBottom: 6 }} data-testid="walkthrough-label">
              <strong>{t.walkthroughNotice}</strong>{' '}
              {isPlayingTour ? '— camera moving through rooms...' : ''}
            </div>
            <div style={{ border: '1px solid #cbd5e1', borderRadius: 10, overflow: 'hidden', background: '#dbeafe' }}>
              <canvas
                ref={canvasRef}
                style={{ display: 'block', width: '100%', height: 'auto', cursor: 'grab' }}
                data-testid="viewer3d-canvas"
              />
            </div>
          </div>

          {recordError && (
            <div className="warning-box" data-testid="walkthrough-error-box">
              {recordError}
            </div>
          )}

          {clip && (
            <div className="success-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }} data-testid="walkthrough-clip-ready">
              <span>
                <strong>{t.walkthroughNotice}</strong> ({Math.round(clip.bytes / 1024)} KB, {clip.mimeType})
              </span>
              <a
                className="btn btn-inline"
                href={clip.url}
                download={`nirmansathi-preview-walkthrough.${clip.extension}`}
                data-testid="download-walkthrough-btn"
              >
                {t.downloadWalkthroughBtn}
              </a>
            </div>
          )}
        </>
      )}
    </section>
  );
}
