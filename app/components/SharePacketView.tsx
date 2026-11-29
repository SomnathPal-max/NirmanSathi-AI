import React, { useEffect, useMemo, useState } from 'react';
import type { Lang, PlanVersion, SharePacket } from '../../contract/types';
import { loadKnowledgeSetInBrowser } from '../../rule-engine/knowledgeBrowser';
import { HouseViewer3D } from '../../viewer-3d/HouseViewer3D';
import { COPY } from '../i18n';
import { initFirebaseFromServer } from '../lib/firebase';
import { loadPublicSharePacket } from '../lib/shareAndDeleteStore';

interface SharePacketViewProps {
  token: string;
  initialLang: Lang;
}

/**
 * Step 11 Public Read-Only Share Packet View (/share/<token>).
 * Opens directly without signing in; stops showing immediately once sharing is turned off or data deleted.
 */
export function SharePacketView({ token, initialLang }: SharePacketViewProps) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [loading, setLoading] = useState(true);
  const [packet, setPacket] = useState<SharePacket | null>(null);
  const t = COPY[lang];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const bundle = await initFirebaseFromServer(true);
        if (bundle.configured && bundle.db) {
          const res = await loadPublicSharePacket(bundle.db, token);
          if (!cancelled) {
            if (res.status === 'active') {
              setPacket(res.packet);
              setLang(res.packet.snapshot.language || initialLang);
            } else {
              setPacket(null);
            }
          }
        } else {
          const res = await fetch(`/api/local-shares/${encodeURIComponent(token)}`);
          const data = await res.json();
          if (!cancelled && res.ok && data?.ok && data?.packet?.active) {
            setPacket(data.packet as SharePacket);
            setLang(data.packet.snapshot.language || initialLang);
          } else if (!cancelled) {
            setPacket(null);
          }
        }
      } catch {
        if (!cancelled) setPacket(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, initialLang]);

  const snapshotVersion: PlanVersion[] = useMemo(() => {
    if (!packet) return [];
    return [
      {
        versionId: `shared_v${packet.snapshot.versionNumber}`,
        versionNumber: packet.snapshot.versionNumber,
        parentVersionId: null,
        source: 'owner_confirmation',
        confirmedByOwner: true,
        reason: packet.snapshot.projectTitle,
        planData: packet.snapshot.planData,
        createdAt: packet.createdAt
      }
    ];
  }, [packet]);

  return (
    <main className="laptop-shell" data-testid="public-share-shell">
      <header className="top-bar">
        <div className="brand-wrap">
          <span className="brand-mark" aria-hidden="true">
            NS
          </span>
          <div>
            <h1 className="brand">{t.title}</h1>
            <div className="brand-tagline">{t.shareReadOnlySubtitle}</div>
          </div>
        </div>
        <div className="top-controls">
          <a href="/" className="btn-link">
            {t.shareBackHomeLink}
          </a>
          <div className="lang-group" role="group" aria-label="Language">
            {(['en', 'hi', 'bn'] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                className={`lang-btn ${lang === code ? 'active' : ''}`}
                onClick={() => setLang(code)}
              >
                {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'বাংলা'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="safety-banner">{t.safetyLine}</div>

      {loading ? (
        <section className="card" style={{ marginTop: 18 }} data-testid="share-loading-box">
          <p className="muted">{t.shareLoadingMsg}</p>
        </section>
      ) : !packet ? (
        <section className="card error-box" style={{ marginTop: 18 }} data-testid="share-revoked-notice">
          <h2 style={{ marginTop: 0 }}>{t.shareUnavailableTitle}</h2>
          <p>{t.shareUnavailableBody}</p>
        </section>
      ) : (
        <div data-testid="public-share-view">
          <section className="card" style={{ marginTop: 18 }}>
            <h2 style={{ margin: 0 }}>
              {packet.snapshot.projectTitle} (v{packet.snapshot.versionNumber})
            </h2>
            <p className="muted" style={{ margin: '6px 0 0' }}>
              {t.confirmedOwnerBadge} — {t.shareReadOnlySubtitle}
            </p>
            <div style={{ marginTop: 12 }}>
              <strong>{t.roomsHeading} ({packet.snapshot.planData.rooms.length})</strong>
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                {packet.snapshot.planData.rooms.map((r) => (
                  <li key={r.roomId}>
                    {r.name}: {r.widthM ?? '?'} m × {r.lengthM ?? '?'} m ({r.areaSqM ?? '?'} sq m)
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="card" style={{ marginTop: 18 }} data-testid="share-findings-list">
            <h2 style={{ marginTop: 0 }}>{t.checksHeading}</h2>
            {packet.snapshot.findings.map((f) => (
              <div key={f.findingId} className="item-editor-card">
                <span className={f.label === 'Must fix' ? 'badge conf-low' : f.label === 'Ask engineer' ? 'badge badge-warn' : 'badge badge-ok'}>
                  {f.label === 'Must fix'
                    ? t.labelMustFix
                    : f.label === 'Ask engineer'
                      ? t.labelAskEngineer
                      : t.labelLooksFine}
                </span>
                <p style={{ margin: '6px 0' }}>{f.plainReason}</p>
                <div className="muted" style={{ fontSize: '0.84rem' }}>
                  <strong>{t.sourcePrefix}:</strong> {f.sourceDocument} — {f.sourceClause}
                </div>
                <div style={{ marginTop: 4, fontSize: '0.9rem' }}>
                  <strong>{t.builderQuestionPrefix}:</strong> {f.builderQuestion}
                </div>
              </div>
            ))}
          </section>

          <section className="card" style={{ marginTop: 18 }} data-testid="share-builder-questions">
            <h2 style={{ marginTop: 0 }}>{t.builderChecklistHeading}</h2>
            <ol style={{ margin: '8px 0 0 18px', padding: 0 }}>
              {packet.snapshot.builderQuestions.map((q, idx) => (
                <li key={idx} style={{ marginBottom: 6 }}>
                  {q}
                </li>
              ))}
            </ol>
          </section>

          {packet.snapshot.siteStudySummary && (
            <section className="card" style={{ marginTop: 18 }} data-testid="share-site-hints">
              <h2 style={{ marginTop: 0 }}>{t.siteHintsHeading}</h2>
              {packet.snapshot.siteStudySummary.siteHints.length > 0 && (
                <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                  {packet.snapshot.siteStudySummary.siteHints.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}
              {packet.snapshot.siteStudySummary.airHint && (
                <p className="muted" style={{ marginTop: 8 }}>
                  PM2.5: {packet.snapshot.siteStudySummary.airHint.pm2_5 ?? 'N/A'} ug/m3 | US AQI:{' '}
                  {packet.snapshot.siteStudySummary.airHint.usAqi ?? 'N/A'} —{' '}
                  {packet.snapshot.siteStudySummary.airHint.disclaimer}{' '}
                  <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                    Open-Meteo (https://open-meteo.com/)
                  </a>
                </p>
              )}
            </section>
          )}

          <HouseViewer3D
            t={t}
            lang={lang}
            versions={snapshotVersion}
            knowledgeDefaultFloorHeightM={
              loadKnowledgeSetInBrowser(packet.snapshot.planData.areaContext).defaultFloorHeightM
            }
            lat={22.5726}
            lng={88.3639}
          />
        </div>
      )}
    </main>
  );
}
