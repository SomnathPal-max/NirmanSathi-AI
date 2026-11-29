import React, { useMemo, useState } from 'react';
import type {
  Confidence,
  OpeningExposure,
  PlanData,
  PlanFileRecord,
  PlanVersion,
  RoomSpec,
  RoomType,
  WallSide
} from '../../contract/types';
import { validatePlanData } from '../../contract/validators';
import type { Copy, Lang } from '../i18n';
import { formatLimitOrErrorMessage } from '../lib/limits';
import type { PlanReaderModelChoice } from '../lib/planReaderClient';
import {
  collectNeedsAttentionItems,
  createEmptyDoor,
  createEmptyRoom,
  createEmptyStair,
  createEmptyWindow,
  sortRoomsAttentionFirst,
  withUpdatedRoomMetrics
} from '../lib/planVersions';

interface PlanConfirmPanelProps {
  t: Copy;
  lang: Lang;
  files: PlanFileRecord[];
  selectedModel: PlanReaderModelChoice;
  onSelectModel: (model: PlanReaderModelChoice) => void;
  readingBusy: boolean;
  confirmBusy: boolean;
  readingsUsed: number;
  maxReadingsPerDay: number;
  readError: string | null;
  confirmError: string | null;
  draftPlan: PlanData | null;
  draftConfirmed: boolean;
  versions: PlanVersion[];
  onReadPlan: () => void;
  onStartManualDraft: () => void;
  onChangeDraft: (next: PlanData) => void;
  onConfirmPlan: () => void;
}

const ROOM_TYPES: RoomType[] = [
  'bedroom',
  'living',
  'dining',
  'kitchen',
  'kitchen_dining',
  'bathroom',
  'wc',
  'bathroom_wc',
  'habitable',
  'corridor',
  'porch',
  'store',
  'utility',
  'garage',
  'pantry',
  'other'
];

const WALL_SIDES: WallSide[] = ['N', 'E', 'S', 'W', 'internal', 'unknown'];
const EXPOSURES: OpeningExposure[] = ['exterior', 'shaft', 'internal', 'unknown'];
const CONFIDENCES: Confidence[] = ['high', 'medium', 'low'];

function parseNullablePositive(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

function parseNullableNonNeg(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : null;
}

function confidenceLabel(conf: Confidence, t: Copy): string {
  if (conf === 'high') return t.confHigh;
  if (conf === 'medium') return t.confMedium;
  return t.confLow;
}

/** Interactive plan reading, visual overlay, priority review, and confirmation panel (Step 4). */
export function PlanConfirmPanel({
  t,
  lang,
  files,
  selectedModel,
  onSelectModel,
  readingBusy,
  confirmBusy,
  readingsUsed,
  maxReadingsPerDay,
  readError,
  confirmError,
  draftPlan,
  draftConfirmed,
  versions,
  onReadPlan,
  onStartManualDraft,
  onChangeDraft,
  onConfirmPlan
}: PlanConfirmPanelProps) {
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [showOverlay, setShowOverlay] = useState(true);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [compassStatus, setCompassStatus] = useState<string | null>(null);
  const [referenceNotes, setReferenceNotes] = useState('');

  const activeFile = files[activePageIdx] || files[0] || null;

  const attentionItems = useMemo(
    () => (draftPlan ? collectNeedsAttentionItems(draftPlan) : []),
    [draftPlan]
  );

  const sortedRooms = useMemo(
    () => (draftPlan ? sortRoomsAttentionFirst(draftPlan.rooms) : []),
    [draftPlan]
  );

  const validation = useMemo(
    () => (draftPlan ? validatePlanData(draftPlan) : null),
    [draftPlan]
  );

  // Compute SVG overlay viewport in metres across rooms with boundsM or plot dimensions
  const overlayLayout = useMemo(() => {
    if (!draftPlan) return null;
    const boundedRooms = draftPlan.rooms.filter((r) => r.boundsM && r.boundsM.widthM > 0 && r.boundsM.lengthM > 0);
    let maxW = draftPlan.plot.widthM || 12;
    let maxH = draftPlan.plot.depthM || 12;
    for (const r of boundedRooms) {
      if (r.boundsM) {
        maxW = Math.max(maxW, r.boundsM.xM + r.boundsM.widthM + 1);
        maxH = Math.max(maxH, r.boundsM.yM + r.boundsM.lengthM + 1);
      }
    }
    // Synthesize non-overlapping grid boxes for rooms lacking boundsM
    const roomsWithBoxes = draftPlan.rooms.map((r, idx) => {
      if (r.boundsM && r.boundsM.widthM > 0 && r.boundsM.lengthM > 0) {
        return { room: r, box: r.boundsM };
      }
      const cols = 3;
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellW = maxW / cols;
      const w = Math.min(cellW * 0.85, r.widthM || cellW * 0.75);
      const h = Math.min(4, r.lengthM || 3.2);
      return {
        room: r,
        box: {
          xM: 0.6 + col * cellW,
          yM: 0.6 + row * 4.2,
          widthM: w,
          lengthM: h
        }
      };
    });
    for (const item of roomsWithBoxes) {
      maxW = Math.max(maxW, item.box.xM + item.box.widthM + 0.8);
      maxH = Math.max(maxH, item.box.yM + item.box.lengthM + 0.8);
    }
    return { viewW: maxW, viewH: maxH, items: roomsWithBoxes };
  }, [draftPlan]);

  function handleCompassRequest() {
    if (!draftPlan) return;
    setCompassStatus(null);
    const winAny = window as any;
    if (!('DeviceOrientationEvent' in window)) {
      setCompassStatus(t.noCompassMsg);
      return;
    }

    const startListen = () => {
      let handled = false;
      const timer = window.setTimeout(() => {
        if (!handled) {
          window.removeEventListener('deviceorientation', handler);
          setCompassStatus(t.noCompassMsg);
        }
      }, 1500);

      const handler = (ev: DeviceOrientationEvent) => {
        const anyEv = ev as any;
        const heading =
          typeof anyEv.webkitCompassHeading === 'number'
            ? anyEv.webkitCompassHeading
            : typeof ev.alpha === 'number'
              ? (360 - ev.alpha) % 360
              : null;
        if (heading !== null && Number.isFinite(heading)) {
          handled = true;
          window.clearTimeout(timer);
          window.removeEventListener('deviceorientation', handler);
          onChangeDraft({
            ...draftPlan,
            northDirectionDeg: Math.round(heading) % 360,
            northConfidence: 'medium'
          });
        }
      };
      window.addEventListener('deviceorientation', handler);
    };

    if (typeof winAny.DeviceOrientationEvent?.requestPermission === 'function') {
      winAny.DeviceOrientationEvent.requestPermission()
        .then((res: string) => {
          if (res === 'granted') startListen();
          else setCompassStatus(t.noCompassMsg);
        })
        .catch(() => setCompassStatus(t.noCompassMsg));
    } else {
      startListen();
    }
  }

  function updateRoom(roomId: string, patch: Partial<RoomSpec>) {
    if (!draftPlan) return;
    onChangeDraft({
      ...draftPlan,
      rooms: draftPlan.rooms.map((r) => (r.roomId === roomId ? withUpdatedRoomMetrics(r, patch) : r))
    });
  }

  return (
    <section className="card confirm-card" data-testid="step4-confirm-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>{t.readPlanHeading}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            {t.modelSelectLabel}:{' '}
            <select
              className="input-text"
              style={{ width: 'auto', minHeight: 36, padding: '4px 10px', marginTop: 0 }}
              value={selectedModel}
              onChange={(e) => onSelectModel(e.target.value as PlanReaderModelChoice)}
              disabled={readingBusy}
              data-testid="reader-model-select"
            >
              <option value="gemini-3.8-flash">Gemini 3.8 Flash</option>
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
              <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite</option>
            </select>
          </label>
          <button
            type="button"
            className="btn btn-inline"
            onClick={onReadPlan}
            disabled={readingBusy || files.length === 0 || readingsUsed >= maxReadingsPerDay}
            data-testid="read-plan-btn"
          >
            {readingBusy ? t.readingPlanBtn : t.readPlanBtn} ({readingsUsed}/{maxReadingsPerDay})
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-inline"
            onClick={onStartManualDraft}
            disabled={readingBusy}
            data-testid="manual-entry-btn"
          >
            {t.manualEntryBtn}
          </button>
        </div>
      </div>

      {readError && (
        <div className="error-box" data-testid="read-plan-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{readError}</span>
          <button
            type="button"
            className="btn btn-secondary btn-inline"
            onClick={onReadPlan}
            disabled={readingBusy || readingsUsed >= maxReadingsPerDay}
            data-testid="retry-read-btn"
          >
            {t.retryReadBtn}
          </button>
        </div>
      )}

      {!readError && readingsUsed >= maxReadingsPerDay && (
        <div className="warning-box" data-testid="read-daily-cap-banner">
          {formatLimitOrErrorMessage('owner_daily_limit', lang)}
        </div>
      )}

      {!draftPlan && files.length === 0 && (
        <p className="muted" style={{ marginTop: 10 }}>
          {t.noPagesYet}
        </p>
      )}

      {draftPlan && (
        <>
          <div
            className={draftConfirmed ? 'success-box' : 'warning-box'}
            data-testid="confirm-status-banner"
          >
            <strong>{draftConfirmed ? t.confirmedVersionBanner : t.draftUnconfirmedBanner}</strong>
            <div style={{ marginTop: 4 }} data-testid="downstream-lock-status">
              {draftConfirmed ? t.checksUnlockedNote : t.checksLockedNote}
            </div>
          </div>

          <div className="confirm-split">
            {/* Left pane: Shrunk uploaded floor plan with interactive SVG room/window overlay */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {files.map((f, idx) => (
                    <button
                      key={f.fileId}
                      type="button"
                      className={`btn btn-inline ${idx === activePageIdx ? '' : 'btn-secondary'}`}
                      onClick={() => setActivePageIdx(idx)}
                    >
                      Page {f.pageNumber}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-inline"
                  onClick={() => setShowOverlay((prev) => !prev)}
                  data-testid="toggle-overlay-btn"
                >
                  {showOverlay ? t.overlayToggleHide : t.overlayToggleShow}
                </button>
              </div>

              {activeFile && (
                <div className="overlay-stage" data-testid="plan-overlay-stage">
                  <img src={activeFile.dataUrl} alt={`Floor plan page ${activeFile.pageNumber}`} />
                  {showOverlay && overlayLayout && (
                    <svg
                      className="overlay-svg"
                      viewBox={`0 0 ${overlayLayout.viewW} ${overlayLayout.viewH}`}
                      preserveAspectRatio="none"
                      data-testid="plan-overlay-svg"
                    >
                      {/* North indicator badge */}
                      <g transform={`translate(${overlayLayout.viewW - 1.4}, 0.9)`}>
                        <circle r={0.65} fill="rgba(15, 23, 42, 0.82)" />
                        {draftPlan.northDirectionDeg !== null && (
                          <line
                            x1={0}
                            y1={0}
                            x2={Math.sin((draftPlan.northDirectionDeg * Math.PI) / 180) * 0.48}
                            y2={-Math.cos((draftPlan.northDirectionDeg * Math.PI) / 180) * 0.48}
                            stroke="#facc15"
                            strokeWidth={0.1}
                          />
                        )}
                        <text
                          y={0.14}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize={0.42}
                          fontWeight="700"
                        >
                          {draftPlan.northDirectionDeg === null ? 'N?' : 'N'}
                        </text>
                      </g>

                      {overlayLayout.items.map(({ room, box }) => {
                        const stroke =
                          room.confidence === 'high'
                            ? '#0f766e'
                            : room.confidence === 'medium'
                              ? '#b45309'
                              : '#dc2626';
                        const fill =
                          room.roomId === selectedRoomId
                            ? 'rgba(29, 78, 216, 0.22)'
                            : room.confidence === 'low'
                              ? 'rgba(220, 38, 38, 0.14)'
                              : 'rgba(15, 118, 110, 0.12)';
                        const roomWindows = draftPlan.windows.filter((w) => w.roomId === room.roomId);
                        const roomDoors = draftPlan.doors.filter((d) => d.roomId === room.roomId);

                        return (
                          <g
                            key={room.roomId}
                            onClick={() => setSelectedRoomId(room.roomId)}
                            style={{ cursor: 'pointer' }}
                          >
                            <rect
                              x={box.xM}
                              y={box.yM}
                              width={box.widthM}
                              height={box.lengthM}
                              fill={fill}
                              stroke={stroke}
                              strokeWidth={room.roomId === selectedRoomId ? 0.12 : 0.08}
                              strokeDasharray={room.confidence === 'low' ? '0.25 0.15' : undefined}
                            />
                            <text
                              x={box.xM + box.widthM / 2}
                              y={box.yM + box.lengthM / 2 - 0.12}
                              textAnchor="middle"
                              fill="#0f172a"
                              fontSize={0.36}
                              fontWeight="700"
                            >
                              {room.name}
                            </text>
                            <text
                              x={box.xM + box.widthM / 2}
                              y={box.yM + box.lengthM / 2 + 0.34}
                              textAnchor="middle"
                              fill="#1e293b"
                              fontSize={0.28}
                            >
                              {room.widthM ?? '?'} m × {room.lengthM ?? '?'} m ({room.areaSqM ?? '?'} sq m)
                            </text>

                            {roomWindows.map((win) => {
                              const ratio = win.positionRatio ?? 0.5;
                              const wx =
                                win.wallSide === 'W'
                                  ? box.xM
                                  : win.wallSide === 'E'
                                    ? box.xM + box.widthM
                                    : box.xM + box.widthM * ratio;
                              const wy =
                                win.wallSide === 'N'
                                  ? box.yM
                                  : win.wallSide === 'S'
                                    ? box.yM + box.lengthM
                                    : box.yM + box.lengthM * ratio;
                              return (
                                <circle
                                  key={win.windowId}
                                  cx={wx}
                                  cy={wy}
                                  r={0.18}
                                  fill="#0284c7"
                                  stroke="#fff"
                                  strokeWidth={0.05}
                                />
                              );
                            })}

                            {roomDoors.map((door) => {
                              const ratio = door.positionRatio ?? 0.35;
                              const dx =
                                door.wallSide === 'W'
                                  ? box.xM
                                  : door.wallSide === 'E'
                                    ? box.xM + box.widthM
                                    : box.xM + box.widthM * ratio;
                              const dy =
                                door.wallSide === 'S'
                                  ? box.yM + box.lengthM
                                  : door.wallSide === 'N'
                                    ? box.yM
                                    : box.yM + box.lengthM * ratio;
                              return (
                                <rect
                                  key={door.doorId}
                                  x={dx - 0.14}
                                  y={dy - 0.14}
                                  width={0.28}
                                  height={0.28}
                                  fill="#ea580c"
                                  stroke="#fff"
                                  strokeWidth={0.04}
                                />
                              );
                            })}
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              )}

              {/* Optional hand-written comparison notes box (no bundled sample data) */}
              <div style={{ marginTop: 12 }}>
                <label className="field-label">
                  {t.compareNotesHeading}
                  <textarea
                    className="textarea-text"
                    value={referenceNotes}
                    onChange={(e) => setReferenceNotes(e.target.value)}
                    placeholder={t.compareNotesPlaceholder}
                    data-testid="reference-compare-notes"
                  />
                </label>
              </div>
            </div>

            {/* Right pane: Priority questions first + editable metre measurements + Confirm */}
            <div>
              {/* 1. Ask low-confidence and "unknown" items first */}
              <div className="attention-card" data-testid="needs-attention-list">
                <strong>
                  {t.checkFirstHeading} ({attentionItems.length})
                </strong>
                {attentionItems.length === 0 ? (
                  <p className="muted" style={{ margin: '6px 0 0' }}>
                    {t.allClearAttentionNote}
                  </p>
                ) : (
                  <ul style={{ margin: '8px 0 0 18px', padding: 0 }}>
                    {attentionItems.map((item) => (
                      <li key={item.id} style={{ marginBottom: 4, fontSize: '0.92rem' }}>
                        <strong>{item.label}:</strong> {item.detail}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 2. North direction & phone/browser compass */}
              <div className="item-editor-card" data-testid="north-editor">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{t.northHeading}</strong>
                  <span className={`conf-pill conf-${draftPlan.northConfidence}`}>
                    {confidenceLabel(draftPlan.northConfidence, t)}
                  </span>
                </div>
                {draftPlan.northDirectionDeg === null && (
                  <p className="muted" style={{ margin: '6px 0' }}>
                    {t.northUnknownLabel}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {[
                    { deg: 0, label: t.northBtnTop },
                    { deg: 90, label: t.northBtnRight },
                    { deg: 180, label: t.northBtnBottom },
                    { deg: 270, label: t.northBtnLeft }
                  ].map((opt) => (
                    <button
                      key={opt.deg}
                      type="button"
                      className={`btn btn-inline ${draftPlan.northDirectionDeg === opt.deg ? '' : 'btn-secondary'}`}
                      onClick={() =>
                        onChangeDraft({
                          ...draftPlan,
                          northDirectionDeg: opt.deg,
                          northConfidence: 'high'
                        })
                      }
                      data-testid={`north-quick-${opt.deg}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-secondary btn-inline"
                    onClick={handleCompassRequest}
                    data-testid="device-compass-btn"
                  >
                    {t.compassBtn}
                  </button>
                </div>
                <label className="field-label">
                  North angle (deg, 0–359)
                  <input
                    type="number"
                    min={0}
                    max={359}
                    step="1"
                    className="input-text"
                    value={draftPlan.northDirectionDeg ?? ''}
                    onChange={(e) => {
                      const trimmed = e.target.value.trim();
                      const val = trimmed ? ((Number(trimmed) % 360) + 360) % 360 : null;
                      onChangeDraft({
                        ...draftPlan,
                        northDirectionDeg: val !== null && Number.isFinite(val) ? val : null,
                        northConfidence: val !== null ? 'high' : 'low'
                      });
                    }}
                    placeholder="unknown"
                    data-testid="north-deg-input"
                  />
                </label>
                {compassStatus && <div className="warning-box">{compassStatus}</div>}
              </div>

              {/* 3. Plot & Building Setbacks (m / sq m) */}
              <div className="item-editor-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{t.plotSetbacksHeading}</strong>
                  <span className={`conf-pill conf-${draftPlan.plot.confidence}`}>
                    {confidenceLabel(draftPlan.plot.confidence, t)}
                  </span>
                </div>
                <div className="field-grid-4">
                  <label className="field-label">
                    {t.plotWidthLabel}
                    <input
                      type="number"
                      step="0.01"
                      className="input-text"
                      value={draftPlan.plot.widthM ?? ''}
                      onChange={(e) => {
                        const widthM = parseNullablePositive(e.target.value);
                        const depthM = draftPlan.plot.depthM;
                        onChangeDraft({
                          ...draftPlan,
                          plot: {
                            ...draftPlan.plot,
                            widthM,
                            areaSqM:
                              widthM !== null && depthM !== null
                                ? Math.round(widthM * depthM * 100) / 100
                                : draftPlan.plot.areaSqM,
                            confidence: 'high'
                          }
                        });
                      }}
                    />
                  </label>
                  <label className="field-label">
                    {t.plotDepthLabel}
                    <input
                      type="number"
                      step="0.01"
                      className="input-text"
                      value={draftPlan.plot.depthM ?? ''}
                      onChange={(e) => {
                        const depthM = parseNullablePositive(e.target.value);
                        const widthM = draftPlan.plot.widthM;
                        onChangeDraft({
                          ...draftPlan,
                          plot: {
                            ...draftPlan.plot,
                            depthM,
                            areaSqM:
                              widthM !== null && depthM !== null
                                ? Math.round(widthM * depthM * 100) / 100
                                : draftPlan.plot.areaSqM,
                            confidence: 'high'
                          }
                        });
                      }}
                    />
                  </label>
                  <label className="field-label">
                    {t.plotAreaLabel}
                    <input
                      type="number"
                      step="0.01"
                      className="input-text"
                      value={draftPlan.plot.areaSqM ?? ''}
                      onChange={(e) =>
                        onChangeDraft({
                          ...draftPlan,
                          plot: { ...draftPlan.plot, areaSqM: parseNullablePositive(e.target.value) }
                        })
                      }
                    />
                  </label>
                  <label className="field-label">
                    {t.bldgHeightLabel}
                    <input
                      type="number"
                      step="0.01"
                      className="input-text"
                      value={draftPlan.buildingOutline.buildingHeightM ?? ''}
                      onChange={(e) =>
                        onChangeDraft({
                          ...draftPlan,
                          buildingOutline: {
                            ...draftPlan.buildingOutline,
                            buildingHeightM: parseNullablePositive(e.target.value)
                          }
                        })
                      }
                    />
                  </label>
                </div>

                <div className="field-grid-4">
                  {(
                    [
                      ['frontM', t.frontSetbackLabel],
                      ['rearM', t.rearSetbackLabel],
                      ['leftSideM', t.leftSetbackLabel],
                      ['rightSideM', t.rightSetbackLabel]
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="field-label">
                      {label}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={draftPlan.buildingOutline.setbacksM[key] ?? ''}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            buildingOutline: {
                              ...draftPlan.buildingOutline,
                              setbacksM: {
                                ...draftPlan.buildingOutline.setbacksM,
                                [key]: parseNullableNonNeg(e.target.value)
                              }
                            }
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* 4. Rooms (sorted low-confidence first) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <strong>
                  {t.roomsHeading} ({draftPlan.rooms.length})
                </strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-inline"
                  onClick={() =>
                    onChangeDraft({
                      ...draftPlan,
                      rooms: [...draftPlan.rooms, createEmptyRoom(1)]
                    })
                  }
                  data-testid="add-room-btn"
                >
                  {t.addRoomBtn}
                </button>
              </div>

              {sortedRooms.map((room) => (
                <div
                  key={room.roomId}
                  className={`item-editor-card conf-${room.confidence} ${room.roomId === selectedRoomId ? 'selected-room' : ''}`}
                  data-testid="room-editor-card"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <input
                      type="text"
                      className="input-text"
                      style={{ marginTop: 0, fontWeight: 600 }}
                      value={room.name}
                      onChange={(e) => updateRoom(room.roomId, { name: e.target.value })}
                    />
                    <span className={`conf-pill conf-${room.confidence}`}>
                      {confidenceLabel(room.confidence, t)}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-inline"
                      onClick={() =>
                        onChangeDraft({
                          ...draftPlan,
                          rooms: draftPlan.rooms.filter((r) => r.roomId !== room.roomId)
                        })
                      }
                      disabled={draftPlan.rooms.length <= 1}
                    >
                      {t.removeItemBtn}
                    </button>
                  </div>

                  <div className="field-grid-4">
                    <label className="field-label">
                      Type
                      <select
                        className="input-text"
                        value={room.roomType}
                        onChange={(e) => updateRoom(room.roomId, { roomType: e.target.value as RoomType })}
                      >
                        {ROOM_TYPES.map((rt) => (
                          <option key={rt} value={rt}>
                            {rt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      {t.widthMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={room.widthM ?? ''}
                        onChange={(e) =>
                          updateRoom(room.roomId, {
                            widthM: parseNullablePositive(e.target.value),
                            confidence: 'high'
                          })
                        }
                      />
                    </label>
                    <label className="field-label">
                      {t.lengthMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={room.lengthM ?? ''}
                        onChange={(e) =>
                          updateRoom(room.roomId, {
                            lengthM: parseNullablePositive(e.target.value),
                            confidence: 'high'
                          })
                        }
                      />
                    </label>
                    <label className="field-label">
                      {t.areaSqMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={room.areaSqM ?? ''}
                        onChange={(e) =>
                          updateRoom(room.roomId, {
                            areaSqM: parseNullablePositive(e.target.value)
                          })
                        }
                      />
                    </label>
                  </div>
                </div>
              ))}

              {/* 5. Windows */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <strong>
                  {t.windowsHeading} ({draftPlan.windows.length})
                </strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-inline"
                  onClick={() =>
                    onChangeDraft({
                      ...draftPlan,
                      windows: [
                        ...draftPlan.windows,
                        createEmptyWindow(draftPlan.rooms[0]?.roomId || 'room_1')
                      ]
                    })
                  }
                >
                  {t.addWindowBtn}
                </button>
              </div>

              {draftPlan.windows.map((win) => (
                <div key={win.windowId} className={`item-editor-card conf-${win.confidence}`}>
                  <div className="field-grid-4">
                    <label className="field-label">
                      Room
                      <select
                        className="input-text"
                        value={win.roomId}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId ? { ...w, roomId: e.target.value } : w
                            )
                          })
                        }
                      >
                        {draftPlan.rooms.map((r) => (
                          <option key={r.roomId} value={r.roomId}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      {t.wallSideLabel}
                      <select
                        className="input-text"
                        value={win.wallSide}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId
                                ? { ...w, wallSide: e.target.value as WallSide, confidence: 'high' }
                                : w
                            )
                          })
                        }
                      >
                        {WALL_SIDES.map((ws) => (
                          <option key={ws} value={ws}>
                            {ws}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      {t.opensToLabel}
                      <select
                        className="input-text"
                        value={win.opensTo}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId
                                ? { ...w, opensTo: e.target.value as OpeningExposure, confidence: 'high' }
                                : w
                            )
                          })
                        }
                      >
                        {EXPOSURES.map((ex) => (
                          <option key={ex} value={ex}>
                            {ex}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      {t.widthMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={win.widthM ?? ''}
                        onChange={(e) => {
                          const widthM = parseNullablePositive(e.target.value);
                          const heightM = win.heightM;
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId
                                ? {
                                    ...w,
                                    widthM,
                                    areaSqM:
                                      widthM !== null && heightM !== null
                                        ? Math.round(widthM * heightM * 100) / 100
                                        : w.areaSqM,
                                    confidence: 'high'
                                  }
                                : w
                            )
                          });
                        }}
                      />
                    </label>
                  </div>
                  <div className="field-grid-3" style={{ marginTop: 6 }}>
                    <label className="field-label">
                      {t.heightMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={win.heightM ?? ''}
                        onChange={(e) => {
                          const heightM = parseNullablePositive(e.target.value);
                          const widthM = win.widthM;
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId
                                ? {
                                    ...w,
                                    heightM,
                                    areaSqM:
                                      widthM !== null && heightM !== null
                                        ? Math.round(widthM * heightM * 100) / 100
                                        : w.areaSqM,
                                    confidence: 'high'
                                  }
                                : w
                            )
                          });
                        }}
                      />
                    </label>
                    <label className="field-label">
                      {t.areaSqMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={win.areaSqM ?? ''}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId
                                ? { ...w, areaSqM: parseNullablePositive(e.target.value) }
                                : w
                            )
                          })
                        }
                      />
                    </label>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                      <select
                        className="input-text"
                        style={{ width: 'auto' }}
                        value={win.confidence}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.map((w) =>
                              w.windowId === win.windowId
                                ? { ...w, confidence: e.target.value as Confidence }
                                : w
                            )
                          })
                        }
                      >
                        {CONFIDENCES.map((c) => (
                          <option key={c} value={c}>
                            {confidenceLabel(c, t)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-secondary btn-inline"
                        onClick={() =>
                          onChangeDraft({
                            ...draftPlan,
                            windows: draftPlan.windows.filter((w) => w.windowId !== win.windowId)
                          })
                        }
                      >
                        {t.removeItemBtn}
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {/* 6. Doors & Stairs compact rows */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <strong>
                  {t.doorsHeading} ({draftPlan.doors.length}) & {t.stairsHeading} ({draftPlan.stairs.length})
                </strong>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-inline"
                    onClick={() =>
                      onChangeDraft({
                        ...draftPlan,
                        doors: [
                          ...draftPlan.doors,
                          createEmptyDoor(draftPlan.rooms[0]?.roomId || 'room_1')
                        ]
                      })
                    }
                  >
                    {t.addDoorBtn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-inline"
                    onClick={() =>
                      onChangeDraft({
                        ...draftPlan,
                        stairs: [...draftPlan.stairs, createEmptyStair()]
                      })
                    }
                  >
                    {t.addStairBtn}
                  </button>
                </div>
              </div>

              {draftPlan.doors.map((door) => (
                <div key={door.doorId} className="item-editor-card">
                  <div className="field-grid-4">
                    <label className="field-label">
                      Room
                      <select
                        className="input-text"
                        value={door.roomId}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            doors: draftPlan.doors.map((d) =>
                              d.doorId === door.doorId ? { ...d, roomId: e.target.value } : d
                            )
                          })
                        }
                      >
                        {draftPlan.rooms.map((r) => (
                          <option key={r.roomId} value={r.roomId}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      {t.wallSideLabel}
                      <select
                        className="input-text"
                        value={door.wallSide}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            doors: draftPlan.doors.map((d) =>
                              d.doorId === door.doorId
                                ? { ...d, wallSide: e.target.value as WallSide }
                                : d
                            )
                          })
                        }
                      >
                        {WALL_SIDES.map((ws) => (
                          <option key={ws} value={ws}>
                            {ws}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field-label">
                      {t.widthMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={door.widthM ?? ''}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            doors: draftPlan.doors.map((d) =>
                              d.doorId === door.doorId
                                ? { ...d, widthM: parseNullablePositive(e.target.value), confidence: 'high' }
                                : d
                            )
                          })
                        }
                      />
                    </label>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-inline"
                        onClick={() =>
                          onChangeDraft({
                            ...draftPlan,
                            doors: draftPlan.doors.filter((d) => d.doorId !== door.doorId)
                          })
                        }
                      >
                        {t.removeItemBtn}
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {draftPlan.stairs.map((stair) => (
                <div key={stair.stairId} className="item-editor-card">
                  <div className="field-grid-4">
                    <label className="field-label">
                      {t.widthMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={stair.widthM ?? ''}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            stairs: draftPlan.stairs.map((s) =>
                              s.stairId === stair.stairId
                                ? { ...s, widthM: parseNullablePositive(e.target.value), confidence: 'high' }
                                : s
                            )
                          })
                        }
                      />
                    </label>
                    <label className="field-label">
                      {t.riserMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={stair.riserM ?? ''}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            stairs: draftPlan.stairs.map((s) =>
                              s.stairId === stair.stairId
                                ? { ...s, riserM: parseNullablePositive(e.target.value), confidence: 'high' }
                                : s
                            )
                          })
                        }
                      />
                    </label>
                    <label className="field-label">
                      {t.treadMLabel}
                      <input
                        type="number"
                        step="0.01"
                        className="input-text"
                        value={stair.treadM ?? ''}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draftPlan,
                            stairs: draftPlan.stairs.map((s) =>
                              s.stairId === stair.stairId
                                ? { ...s, treadM: parseNullablePositive(e.target.value), confidence: 'high' }
                                : s
                            )
                          })
                        }
                      />
                    </label>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-inline"
                        onClick={() =>
                          onChangeDraft({
                            ...draftPlan,
                            stairs: draftPlan.stairs.filter((s) => s.stairId !== stair.stairId)
                          })
                        }
                      >
                        {t.removeItemBtn}
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Validation & Confirm action */}
              {validation && !validation.ok && (
                <div className="error-box">{validation.errors.join(' ')}</div>
              )}
              {confirmError && <div className="error-box">{confirmError}</div>}

              <button
                type="button"
                className="btn"
                onClick={onConfirmPlan}
                disabled={confirmBusy || Boolean(validation && !validation.ok)}
                data-testid="confirm-plan-btn"
              >
                {confirmBusy ? t.confirmingPlanBtn : t.confirmPlanBtn}
              </button>

              {versions.length > 0 && (
                <div style={{ marginTop: 14 }} data-testid="versions-list">
                  <strong>
                    {t.versionsHeading} ({versions.length})
                  </strong>
                  {versions.map((ver) => (
                    <div key={ver.versionId} className="version-row" data-testid="version-row">
                      <span>
                        <strong>v{ver.versionNumber}</strong> ({ver.planData.rooms.length} rooms,{' '}
                        {ver.planData.windows.length} windows) — {ver.reason}
                      </span>
                      <span className="badge badge-ok">{t.confirmedOwnerBadge}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
