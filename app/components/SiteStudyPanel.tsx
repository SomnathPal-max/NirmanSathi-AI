import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AirQualityHint,
  CompassDirection8,
  EnvironmentNote,
  Lang,
  ResolvedLocation,
  SitePhotoRecord,
  SitePhotoSlot,
  SiteStudy,
  YesNoUnknown
} from '../../contract/types';
import { getLiveWalkStep, type LiveWalkStepId } from '../../rule-engine/liveWalk';
import { buildSiteHintsList, computeSunPathSummary } from '../../rule-engine/siteHints';
import type { Copy } from '../i18n';
import {
  fetchRegionalAirQuality,
  geocodePlace,
  requestSitePhotoHints
} from '../lib/siteStudyClient';
import { VoiceWalkPanel } from './VoiceWalkPanel';

interface SiteStudyPanelProps {
  t: Copy;
  lang: Lang;
  defaultCity: string;
  study: SiteStudy;
  photos: SitePhotoRecord[];
  maxPhotos: number;
  canFetchAirToday: boolean;
  voiceWalksUsed: number;
  maxVoiceWalksPerDay: number;
  busySave: boolean;
  saveStatus: string | null;
  onAddPhoto: (slot: SitePhotoSlot, file: File) => Promise<void>;
  onRemovePhoto: (photoId: string) => Promise<void>;
  onChangeStudy: (updater: (prev: SiteStudy) => SiteStudy) => void;
  onRecordAirLookup: (airHint: AirQualityHint, updatedStudy: SiteStudy) => Promise<void>;
  onConsumeVoiceWalk: () => Promise<void>;
  onSaveStudy: (studyToSave: SiteStudy) => Promise<void>;
}

const PHOTO_SLOT_LABELS: Record<SitePhotoSlot, Record<Lang, string>> = {
  north_side: { en: 'North side of plot', hi: 'प्लॉट का उत्तर भाग', bn: 'প্লটের উত্তর দিক' },
  east_side: { en: 'East side of plot', hi: 'प्लॉट का पूर्व भाग', bn: 'প্লটের পূর্ব দিক' },
  south_side: { en: 'South side of plot', hi: 'प्लॉट का दक्षिण भाग', bn: 'প্লটের দক্ষিণ দিক' },
  west_side: { en: 'West side of plot', hi: 'प्लॉट का पश्चिम भाग', bn: 'প্লটের পশ্চিম দিক' },
  road: { en: 'Front road / access', hi: 'सामने की सड़क', bn: 'সামনের রাস্তা' },
  neighbours: { en: 'Neighbouring plots/walls', hi: 'पड़ोसी प्लॉट/दीवारें', bn: 'পাশের প্লট/দেয়াল' },
  tall_buildings: { en: 'Nearby tall buildings', hi: 'पास की ऊँची इमारतें', bn: 'পাশের উঁচু বাড়ি' },
  trees: { en: 'Trees / shade cover', hi: 'पेड़ / छाया', bn: 'গাছপালা / ছায়া' },
  monsoon_water_marks: { en: 'Monsoon water / damp marks', hi: 'पानी / सीलन के निशान', bn: 'জল জমা / ড্যাম্পের দাগ' },
  compass: { en: 'Compass / direction photo', hi: 'दिशा / कंपास फ़ोटो', bn: 'দিক / কম্পাসের ছবি' }
};

const WIND_OPTIONS: Array<CompassDirection8 | 'unknown'> = [
  'unknown',
  'S',
  'SE',
  'SW',
  'E',
  'W',
  'N',
  'NE',
  'NW'
];

function formatClockTime(iso: string | null): string {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Step 7 Site Study UI: 8 shrunk plot photos, 3 quick questions, env notes, Open-Meteo location/air, SunCalc sun path. */
export function SiteStudyPanel({
  t,
  lang,
  defaultCity,
  study,
  photos,
  maxPhotos,
  canFetchAirToday,
  voiceWalksUsed,
  maxVoiceWalksPerDay,
  busySave,
  saveStatus,
  onAddPhoto,
  onRemovePhoto,
  onChangeStudy,
  onRecordAirLookup,
  onConsumeVoiceWalk,
  onSaveStudy
}: SiteStudyPanelProps) {
  const [selectedSlot, setSelectedSlot] = useState<SitePhotoSlot>('west_side');
  const [siteSubTab, setSiteSubTab] = useState<'photos' | 'voice'>('photos');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoHintsBusy, setPhotoHintsBusy] = useState(false);

  const [currentVoiceStepId, setCurrentVoiceStepId] = useState<LiveWalkStepId>('north_side');
  const [manualCompletedSteps, setManualCompletedSteps] = useState<LiveWalkStepId[]>([]);
  const [voiceFallbackBanner, setVoiceFallbackBanner] = useState<{
    stepId: LiveWalkStepId;
    reason: string;
  } | null>(null);
  const slotSelectRef = useRef<HTMLSelectElement | null>(null);
  const quickQuestionsRef = useRef<HTMLDivElement | null>(null);

  const completedVoiceSteps = useMemo(() => {
    const photoSlotsDone = photos.map((p) => p.slot as LiveWalkStepId);
    return Array.from(new Set([...photoSlotsDone, ...manualCompletedSteps]));
  }, [photos, manualCompletedSteps]);

  const handleMarkVoiceStepDone = (stepId: LiveWalkStepId) => {
    setManualCompletedSteps((prev) => (prev.includes(stepId) ? prev : [...prev, stepId]));
  };

  const handleSaveVoiceNote = (formattedNote: string) => {
    onChangeStudy((prev) => ({
      ...prev,
      voiceNotes: prev.voiceNotes.includes(formattedNote)
        ? prev.voiceNotes
        : [...prev.voiceNotes, formattedNote]
    }));
  };

  const handleRemoveVoiceNote = (idx: number) => {
    onChangeStudy((prev) => ({
      ...prev,
      voiceNotes: prev.voiceNotes.filter((_, i) => i !== idx)
    }));
  };

  const handleSwitchToTypedAtStep = (stepId: LiveWalkStepId, reason: string) => {
    setSiteSubTab('photos');
    setCurrentVoiceStepId(stepId);
    setVoiceFallbackBanner({ stepId, reason });
    const stepDef = getLiveWalkStep(stepId);
    if (stepDef.slot) {
      setSelectedSlot(stepDef.slot);
      window.setTimeout(() => {
        slotSelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        slotSelectRef.current?.focus();
      }, 60);
    } else {
      window.setTimeout(() => {
        quickQuestionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  };

  const [newNoteText, setNewNoteText] = useState('');
  const [newNoteMustCheck, setNewNoteMustCheck] = useState(true);

  const [placeQuery, setPlaceQuery] = useState(study.location?.placeName || defaultCity || 'Kolkata');
  const [placeMatches, setPlaceMatches] = useState<ResolvedLocation[]>([]);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [latInput, setLatInput] = useState(
    study.location ? String(study.location.lat) : ''
  );
  const [lngInput, setLngInput] = useState(
    study.location ? String(study.location.lng) : ''
  );
  const [placeNameInput, setPlaceNameInput] = useState(study.location?.placeName || '');

  const [airBusy, setAirBusy] = useState(false);
  const [airError, setAirError] = useState<string | null>(null);

  useEffect(() => {
    if (study.location) {
      setLatInput(String(study.location.lat));
      setLngInput(String(study.location.lng));
      setPlaceNameInput(study.location.placeName);
    } else {
      setLatInput('');
      setLngInput('');
      setPlaceNameInput('');
    }
  }, [study.location]);

  const effectiveStudy = useMemo<SiteStudy>(
    () => ({
      ...study,
      photos: photos.length > 0 ? photos : study.photos
    }),
    [study, photos]
  );

  const liveHints = useMemo(
    () => buildSiteHintsList(effectiveStudy, lang),
    [effectiveStudy, lang]
  );

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      await onAddPhoto(selectedSlot, file);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not prepare image.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleAnalyzePhotos = async () => {
    if (photos.length === 0) return;
    setPhotoHintsBusy(true);
    setPhotoError(null);
    try {
      const res = await requestSitePhotoHints(photos, lang);
      if (res.hints.length > 0) {
        onChangeStudy((prev) => {
          const merged = [...prev.siteHints];
          for (const h of res.hints) {
            if (!merged.includes(h)) merged.push(h);
          }
          return { ...prev, siteHints: merged };
        });
      }
    } catch {
      setPhotoError('Photo hints unavailable right now.');
    } finally {
      setPhotoHintsBusy(false);
    }
  };

  const setAnswerYesNo = (
    field: 'monsoonWaterLogging' | 'roadNoisy',
    val: YesNoUnknown
  ) => {
    onChangeStudy((prev) => ({
      ...prev,
      quickAnswers: { ...prev.quickAnswers, [field]: val }
    }));
  };

  const setWindDirection = (dir: CompassDirection8 | 'unknown') => {
    onChangeStudy((prev) => ({
      ...prev,
      quickAnswers: { ...prev.quickAnswers, windDirection: dir }
    }));
  };

  const handleAddNote = () => {
    const clean = newNoteText.trim();
    if (!clean) return;
    const item: EnvironmentNote = {
      noteId: `note_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      text: clean,
      mustCheck: newNoteMustCheck,
      createdAt: new Date().toISOString()
    };
    onChangeStudy((prev) => ({
      ...prev,
      environmentNotes: [...prev.environmentNotes, item]
    }));
    setNewNoteText('');
  };

  const handleRemoveNote = (noteId: string) => {
    onChangeStudy((prev) => ({
      ...prev,
      environmentNotes: prev.environmentNotes.filter((n) => n.noteId !== noteId)
    }));
  };

  const applyResolvedLocation = (loc: ResolvedLocation) => {
    const sun = computeSunPathSummary(loc.lat, loc.lng);
    setLatInput(String(loc.lat));
    setLngInput(String(loc.lng));
    setPlaceNameInput(loc.placeName);
    setGeoError(null);
    setAirError(null);
    onChangeStudy((prev) => ({
      ...prev,
      location: loc,
      sunSummary: sun
    }));
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable — search your city below.');
      return;
    }
    setGeoBusy(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        applyResolvedLocation({
          lat,
          lng,
          placeName: `${lat}, ${lng} (GPS)`,
          source: 'gps'
        });
        setGeoBusy(false);
      },
      () => {
        setGeoBusy(false);
        setGeoError('Could not read GPS location — search your city below.');
      },
      { timeout: 8000 }
    );
  };

  const handleSearchPlace = async () => {
    setGeoBusy(true);
    setGeoError(null);
    setPlaceMatches([]);
    try {
      const res = await geocodePlace(placeQuery);
      if (!res.ok) {
        setGeoError(res.message);
        return;
      }
      if (res.results.length === 0) {
        setGeoError('No matching place found — try a nearby town or enter latitude/longitude.');
        return;
      }
      setPlaceMatches(res.results);
      applyResolvedLocation(res.results[0]);
    } catch {
      setGeoError('Place lookup unavailable right now.');
    } finally {
      setGeoBusy(false);
    }
  };

  const handleManualLocationApply = () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setGeoError('Enter valid latitude (-90 to 90 deg) and longitude (-180 to 180 deg).');
      return;
    }
    applyResolvedLocation({
      lat: Math.round(lat * 10000) / 10000,
      lng: Math.round(lng * 10000) / 10000,
      placeName: placeNameInput.trim() || `${lat}, ${lng}`,
      source: 'manual'
    });
  };

  const handleFetchAirQuality = async () => {
    if (!canFetchAirToday) {
      setAirError(t.airDailyCapReached);
      return;
    }
    const lat = Number(latInput || study.location?.lat);
    const lng = Number(lngInput || study.location?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setAirError('Search or enter a place first to fetch regional air hints.');
      return;
    }
    setAirBusy(true);
    setAirError(null);
    try {
      const res = await fetchRegionalAirQuality(lat, lng);
      if (!res.ok) {
        setAirError(res.message || t.airUnavailableMsg);
        return;
      }
      const nextLoc: ResolvedLocation = study.location || {
        lat,
        lng,
        placeName: placeNameInput.trim() || `${lat}, ${lng}`,
        source: 'manual'
      };
      const nextSun = study.sunSummary || computeSunPathSummary(lat, lng);
      const nextStudy: SiteStudy = {
        ...effectiveStudy,
        location: nextLoc,
        sunSummary: nextSun,
        airHint: res.airHint
      };
      onChangeStudy((prev) => ({
        ...prev,
        location: prev.location || nextLoc,
        sunSummary: prev.sunSummary || nextSun,
        airHint: res.airHint
      }));
      await onRecordAirLookup(res.airHint, nextStudy);
    } catch {
      setAirError(t.airUnavailableMsg);
    } finally {
      setAirBusy(false);
    }
  };

  return (
    <section className="card confirm-card" data-testid="step7-site-study-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>{t.siteStudyHeading}</h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>{t.siteStudyIntro}</p>
        </div>
        <button
          type="button"
          className="btn btn-inline"
          disabled={busySave}
          onClick={() => onSaveStudy(effectiveStudy)}
          data-testid="save-site-study-btn"
        >
          {busySave ? t.savingSiteStudyBtn : t.saveSiteStudyBtn}
        </button>
      </div>

      {saveStatus && (
        <div className="success-box" data-testid="site-study-save-status">
          {saveStatus}
        </div>
      )}

      <div className="subtab-bar" style={{ marginTop: 14 }} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={siteSubTab === 'photos'}
          className={`subtab-btn ${siteSubTab === 'photos' ? 'active' : ''}`}
          onClick={() => setSiteSubTab('photos')}
          data-testid="site-subtab-photos"
        >
          {t.siteTabPhotos} ({photos.length}/{maxPhotos})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={siteSubTab === 'voice'}
          className={`subtab-btn ${siteSubTab === 'voice' ? 'active' : ''}`}
          onClick={() => setSiteSubTab('voice')}
          data-testid="site-subtab-voice"
        >
          {t.siteTabVoice} ({voiceWalksUsed}/{maxVoiceWalksPerDay})
        </button>
      </div>

      {siteSubTab === 'voice' && (
        <VoiceWalkPanel
          t={t}
          lang={lang}
          voiceWalksUsed={voiceWalksUsed}
          maxVoiceWalksPerDay={maxVoiceWalksPerDay}
          voiceNotes={study.voiceNotes}
          currentStepId={currentVoiceStepId}
          completedSteps={completedVoiceSteps}
          onSelectStep={setCurrentVoiceStepId}
          onMarkStepDone={handleMarkVoiceStepDone}
          onSaveVoiceNote={handleSaveVoiceNote}
          onRemoveVoiceNote={handleRemoveVoiceNote}
          onSnapSlotPhoto={onAddPhoto}
          onConsumeVoiceWalk={onConsumeVoiceWalk}
          onSwitchToTypedAtStep={handleSwitchToTypedAtStep}
        />
      )}

      {voiceFallbackBanner && (
        <div className="warning-box" data-testid="voice-fallback-banner">
          <strong>
            {t.voiceFallbackPrefix} #{getLiveWalkStep(voiceFallbackBanner.stepId).order} (
            {getLiveWalkStep(voiceFallbackBanner.stepId).label[lang]}):
          </strong>{' '}
          {voiceFallbackBanner.reason}
        </div>
      )}

      {siteSubTab === 'photos' && (
      <div className="site-study-grid">
        {/* Left Column: Site Photos + 3 Quick Questions + Extra Environment Notes */}
        <div>
          <div className="item-editor-card" style={{ marginTop: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong>{t.sitePhotosHeading}</strong>
              <span className="badge" data-testid="site-photo-count">
                {t.sitePhotosCapNote}: {photos.length} / {maxPhotos}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap', marginTop: 10 }}>
              <div style={{ flex: '1 1 200px' }}>
                <label className="field-label" style={{ marginTop: 0 }} htmlFor="site-photo-slot">
                  {t.sitePhotoSlotLabel}
                </label>
                <select
                  ref={slotSelectRef}
                  id="site-photo-slot"
                  className="input-text"
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value as SitePhotoSlot)}
                  data-testid="site-photo-slot-select"
                >
                  {(Object.keys(PHOTO_SLOT_LABELS) as SitePhotoSlot[]).map((slot) => (
                    <option key={slot} value={slot}>
                      {PHOTO_SLOT_LABELS[slot][lang]}
                    </option>
                  ))}
                </select>
              </div>
              <label
                className="btn btn-inline btn-secondary"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  opacity: photos.length >= maxPhotos || photoBusy ? 0.6 : 1,
                  pointerEvents: photos.length >= maxPhotos || photoBusy ? 'none' : 'auto'
                }}
              >
                {photoBusy ? '...' : t.uploadSitePhotoBtn}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  disabled={photos.length >= maxPhotos || photoBusy}
                  onChange={handlePhotoSelected}
                  data-testid="site-photo-file-input"
                />
              </label>
            </div>

            {photos.length >= maxPhotos && (
              <div className="warning-box" data-testid="photo-cap-banner">
                {t.sitePhotosCapNote}: {photos.length} / {maxPhotos}
              </div>
            )}
            {photoError && <div className="error-box">{photoError}</div>}

            {photos.length > 0 && (
              <>
                <div className="site-photo-thumbs" data-testid="site-photo-thumbs">
                  {photos.map((p) => (
                    <div key={p.photoId} className="site-photo-card" data-testid="site-photo-card">
                      {p.dataUrl ? (
                        <img src={p.dataUrl} alt={PHOTO_SLOT_LABELS[p.slot][lang]} />
                      ) : (
                        <div className="muted" style={{ fontSize: '0.8rem', padding: 12 }}>
                          {PHOTO_SLOT_LABELS[p.slot][lang]}
                        </div>
                      )}
                      <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                        {PHOTO_SLOT_LABELS[p.slot][lang]}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="muted" style={{ fontSize: '0.76rem' }}>
                          {Math.round(p.bytes / 1024)} KB
                        </span>
                        <button
                          type="button"
                          className="btn-link"
                          onClick={() => onRemovePhoto(p.photoId)}
                          data-testid={`remove-site-photo-${p.photoId}`}
                        >
                          {t.removeItemBtn}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-inline"
                  style={{ marginTop: 10 }}
                  disabled={photoHintsBusy}
                  onClick={handleAnalyzePhotos}
                  data-testid="analyze-site-photos-btn"
                >
                  {photoHintsBusy ? t.analyzingSitePhotosBtn : t.analyzeSitePhotosBtn}
                </button>
              </>
            )}
          </div>

          {/* 3 Quick Questions */}
          <div className="item-editor-card" ref={quickQuestionsRef}>
            <strong>{t.siteQuickQuestionsHeading}</strong>

            <div style={{ marginTop: 10 }}>
              <div className="field-label" style={{ marginTop: 0 }}>{t.qMonsoonLabel}</div>
              <div className="site-chip-row" data-testid="q-monsoon-group">
                {(['yes', 'no', 'unknown'] as YesNoUnknown[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`site-chip ${study.quickAnswers.monsoonWaterLogging === opt ? 'active' : ''}`}
                    onClick={() => setAnswerYesNo('monsoonWaterLogging', opt)}
                    data-testid={`q-monsoon-${opt}`}
                  >
                    {opt === 'yes' ? t.yesOption : opt === 'no' ? t.noOption : t.notSureOption}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <div className="field-label" style={{ marginTop: 0 }}>{t.qRoadNoisyLabel}</div>
              <div className="site-chip-row" data-testid="q-road-group">
                {(['yes', 'no', 'unknown'] as YesNoUnknown[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={`site-chip ${study.quickAnswers.roadNoisy === opt ? 'active' : ''}`}
                    onClick={() => setAnswerYesNo('roadNoisy', opt)}
                    data-testid={`q-road-${opt}`}
                  >
                    {opt === 'yes' ? t.yesOption : opt === 'no' ? t.noOption : t.notSureOption}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <div className="field-label" style={{ marginTop: 0 }}>{t.qWindDirLabel}</div>
              <div className="site-chip-row" data-testid="q-wind-group">
                {WIND_OPTIONS.map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    className={`site-chip ${study.quickAnswers.windDirection === dir ? 'active' : ''}`}
                    onClick={() => setWindDirection(dir)}
                    data-testid={`q-wind-${dir}`}
                  >
                    {dir === 'unknown' ? t.notSureOption : dir}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Extra Environment Notes + Must Check */}
          <div className="item-editor-card">
            <strong>{t.envNotesHeading}</strong>
            <textarea
              className="textarea-text"
              placeholder={t.envNotePlaceholder}
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              data-testid="env-note-input"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={newNoteMustCheck}
                  onChange={(e) => setNewNoteMustCheck(e.target.checked)}
                  data-testid="env-note-must-check"
                />
                <span>{t.mustCheckLabel}</span>
              </label>
              <button
                type="button"
                className="btn btn-inline"
                onClick={handleAddNote}
                disabled={!newNoteText.trim()}
                data-testid="add-env-note-btn"
              >
                {t.addEnvNoteBtn}
              </button>
            </div>

            {study.environmentNotes.length > 0 && (
              <div style={{ marginTop: 10 }}>
                {study.environmentNotes.map((note) => (
                  <div key={note.noteId} className="version-row" data-testid="env-note-row">
                    <div>
                      {note.mustCheck && (
                        <span className="badge badge-warn" style={{ marginRight: 8 }}>
                          Must check
                        </span>
                      )}
                      <span>{note.text}</span>
                    </div>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => handleRemoveNote(note.noteId)}
                    >
                      {t.removeItemBtn}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Location Search / GPS / Edit + SunCalc + Open-Meteo Air Hint + Live Hints */}
        <div>
          <div className="item-editor-card" style={{ marginTop: 0 }}>
            <strong>{t.locationAirSunHeading}</strong>

            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-inline btn-secondary"
                disabled={geoBusy}
                onClick={handleUseGps}
                data-testid="use-gps-btn"
              >
                {t.useMyLocationBtn}
              </button>
            </div>

            <label className="field-label" htmlFor="place-search-input">
              {t.placeSearchLabel}
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                id="place-search-input"
                type="text"
                className="input-text"
                style={{ marginTop: 0 }}
                placeholder={t.placeSearchPlaceholder}
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                data-testid="place-search-input"
              />
              <button
                type="button"
                className="btn btn-inline"
                disabled={geoBusy}
                onClick={handleSearchPlace}
                data-testid="find-place-btn"
              >
                {t.findPlaceBtn}
              </button>
            </div>

            {geoError && <div className="error-box">{geoError}</div>}

            {placeMatches.length > 1 && (
              <div className="site-chip-row" style={{ marginTop: 8 }}>
                {placeMatches.map((m, idx) => (
                  <button
                    key={`${m.lat}-${m.lng}-${idx}`}
                    type="button"
                    className={`site-chip ${
                      study.location?.lat === m.lat && study.location?.lng === m.lng ? 'active' : ''
                    }`}
                    onClick={() => applyResolvedLocation(m)}
                  >
                    {m.placeName}
                  </button>
                ))}
              </div>
            )}

            <div className="field-grid-3" style={{ marginTop: 10 }}>
              <div>
                <label className="field-label" style={{ marginTop: 0 }} htmlFor="edit-lat-input">
                  {t.editLatLabel}
                </label>
                <input
                  id="edit-lat-input"
                  type="number"
                  step="0.0001"
                  className="input-text"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  data-testid="edit-lat-input"
                />
              </div>
              <div>
                <label className="field-label" style={{ marginTop: 0 }} htmlFor="edit-lng-input">
                  {t.editLngLabel}
                </label>
                <input
                  id="edit-lng-input"
                  type="number"
                  step="0.0001"
                  className="input-text"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  data-testid="edit-lng-input"
                />
              </div>
              <button
                type="button"
                className="btn btn-inline btn-secondary"
                onClick={handleManualLocationApply}
                data-testid="apply-manual-location-btn"
              >
                {t.applyLocationBtn}
              </button>
            </div>

            {study.location && (
              <div className="info-box" data-testid="resolved-location-box">
                <strong>{study.location.placeName}</strong> ({study.location.lat} deg, {study.location.lng} deg)
              </div>
            )}

            {study.sunSummary && (
              <div className="item-editor-card" style={{ background: '#fff' }} data-testid="sun-path-summary">
                <strong>{t.sunPathHeading}</strong>
                <div className="muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
                  {study.sunSummary.dateIso} — Sunrise {formatClockTime(study.sunSummary.sunriseIso)}, Sunset{' '}
                  {formatClockTime(study.sunSummary.sunsetIso)} | Solar noon altitude{' '}
                  <strong>{study.sunSummary.noonAltitudeDeg} deg</strong>, azimuth{' '}
                  <strong>{study.sunSummary.noonAzimuthDeg} deg</strong> (clockwise from N)
                </div>
              </div>
            )}

            <div style={{ marginTop: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-inline"
                disabled={airBusy || !canFetchAirToday}
                onClick={handleFetchAirQuality}
                data-testid="fetch-air-hint-btn"
              >
                {airBusy ? t.fetchingAirHintBtn : t.fetchAirHintBtn}
              </button>
              {!canFetchAirToday && (
                <span className="muted" style={{ fontSize: '0.84rem' }} data-testid="air-cap-note">
                  {t.airDailyCapReached}
                </span>
              )}
            </div>

            {airError && (
              <div className="warning-box" data-testid="air-error-box">
                {airError}
              </div>
            )}

            {study.airHint && (
              <div className="info-box" data-testid="air-hint-box">
                <div>
                  <strong>PM2.5:</strong> {study.airHint.pm2_5 ?? 'N/A'} ug/m3 |{' '}
                  <strong>PM10:</strong> {study.airHint.pm10 ?? 'N/A'} ug/m3 |{' '}
                  <strong>US AQI:</strong> {study.airHint.usAqi ?? 'N/A'} |{' '}
                  <strong>EU AQI:</strong> {study.airHint.europeanAqi ?? 'N/A'}
                </div>
                <div className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                  {t.airDisclaimerText}{' '}
                  <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noreferrer"
                    data-testid="open-meteo-credit-link"
                  >
                    {t.airCreditLabel} (https://open-meteo.com/)
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="item-editor-card">
            <strong>{t.siteHintsHeading}</strong>
            {liveHints.length === 0 ? (
              <p className="muted" style={{ margin: '8px 0 0', fontSize: '0.88rem' }}>
                —
              </p>
            ) : (
              <ul style={{ margin: '8px 0 0 18px', padding: 0 }} data-testid="live-site-hints-list">
                {liveHints.map((hint, idx) => (
                  <li key={idx} style={{ marginTop: 4, fontSize: '0.9rem' }}>
                    {hint}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
