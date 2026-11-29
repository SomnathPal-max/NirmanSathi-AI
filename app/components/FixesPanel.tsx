import React, { useEffect, useMemo, useState } from 'react';
import type {
  Finding,
  FixProposal,
  Lang,
  PlanVersion
} from '../../contract/types';
import {
  collectStructuralTalkToEngineerItems,
  comparePlanVersions,
  generateFixProposals,
  runDeterministicRuleChecks
} from '../../rule-engine';
import { loadKnowledgeSetInBrowser } from '../../rule-engine/knowledgeBrowser';
import type { Copy } from '../i18n';
import { requestFriendlyProposals } from '../lib/fixPhraserClient';

interface FixesPanelProps {
  t: Copy;
  lang: Lang;
  versions: PlanVersion[];
  areaQuery: string;
  siteLat?: number;
  siteLng?: number;
  rejectedProposalIds: string[];
  acceptedProposalIds: string[];
  lastRerunBanner: string | null;
  regressions: Finding[];
  busyFix: boolean;
  onAcceptProposal: (proposal: FixProposal) => Promise<void>;
  onRejectProposal: (proposal: FixProposal) => Promise<void>;
  onUndoLastVersion: () => Promise<void>;
}

/** Step 9: Single-change deterministic fix proposals, Accept/Reject, immutable versions, Undo, and Compare. */
export function FixesPanel({
  t,
  lang,
  versions,
  areaQuery,
  siteLat,
  siteLng,
  rejectedProposalIds,
  acceptedProposalIds,
  lastRerunBanner,
  regressions,
  busyFix,
  onAcceptProposal,
  onRejectProposal,
  onUndoLastVersion
}: FixesPanelProps) {
  const latestVersion = versions[0] || null;
  const oldestVersion = versions[versions.length - 1] || null;

  const [phrasedMap, setPhrasedMap] = useState<Record<string, { title: string; reason: string }>>({});
  const [phrasingBusy, setPhrasingBusy] = useState(false);

  const [compareBaseId, setCompareBaseId] = useState<string>('');
  const [compareTargetId, setCompareTargetId] = useState<string>('');
  const [showVersionHistory, setShowVersionHistory] = useState<boolean | null>(null);
  const isHistoryOpen = showVersionHistory === null ? versions.length >= 2 : showVersionHistory;

  useEffect(() => {
    setPhrasedMap({});
  }, [latestVersion?.versionId, lang]);

  useEffect(() => {
    if (oldestVersion) {
      setCompareBaseId((prev) =>
        versions.some((v) => v.versionId === prev) ? prev : oldestVersion.versionId
      );
    }
  }, [versions, oldestVersion]);

  useEffect(() => {
    if (latestVersion) {
      setCompareTargetId(latestVersion.versionId);
    }
  }, [latestVersion?.versionId]);

  const knowledge = useMemo(() => {
    const area = areaQuery || latestVersion?.planData.areaContext || 'Kolkata';
    return loadKnowledgeSetInBrowser(area);
  }, [areaQuery, latestVersion?.planData.areaContext]);

  const summary = useMemo(() => {
    if (!latestVersion || !latestVersion.confirmedByOwner) return null;
    return runDeterministicRuleChecks(latestVersion, knowledge, {
      locationLabel: knowledge.areaLabel,
      lat: siteLat,
      lng: siteLng
    });
  }, [latestVersion, knowledge, siteLat, siteLng]);

  const baseProposals = useMemo(() => {
    if (!latestVersion || !summary) return [];
    const autoFixes = generateFixProposals(
      latestVersion,
      knowledge,
      lang,
      rejectedProposalIds,
      acceptedProposalIds
    );
    const structuralCards = collectStructuralTalkToEngineerItems(summary, lang);
    // Avoid duplicating structural items already in autoFixes (e.g. 0-window external cuts)
    const existingFindings = new Set(autoFixes.map((a) => a.findingId));
    const uniqueStructural = structuralCards.filter((s) => !existingFindings.has(s.findingId));
    return [...autoFixes, ...uniqueStructural];
  }, [latestVersion, summary, knowledge, lang, rejectedProposalIds, acceptedProposalIds]);

  const shownProposals = useMemo(
    () =>
      baseProposals.map((p) => {
        const custom = phrasedMap[p.proposalId];
        return custom ? { ...p, title: custom.title, reason: custom.reason } : p;
      }),
    [baseProposals, phrasedMap]
  );

  const handlePolishProposals = async () => {
    if (baseProposals.length === 0) return;
    setPhrasingBusy(true);
    try {
      const res = await requestFriendlyProposals(baseProposals, lang);
      if (!res.usedFallback) {
        const nextMap: Record<string, { title: string; reason: string }> = {};
        for (const p of res.proposals) {
          nextMap[p.proposalId] = { title: p.title, reason: p.reason };
        }
        setPhrasedMap(nextMap);
      }
    } finally {
      setPhrasingBusy(false);
    }
  };

  const baseVer = versions.find((v) => v.versionId === compareBaseId) || oldestVersion;
  const targetVer = versions.find((v) => v.versionId === compareTargetId) || latestVersion;
  const diffs = useMemo(() => {
    if (!baseVer || !targetVer || baseVer.versionId === targetVer.versionId) return [];
    return comparePlanVersions(baseVer, targetVer);
  }, [baseVer, targetVer]);

  const inspectSummary = useMemo(() => {
    if (!baseVer || !baseVer.confirmedByOwner) return null;
    return runDeterministicRuleChecks(baseVer, knowledge, {
      locationLabel: knowledge.areaLabel,
      lat: siteLat,
      lng: siteLng
    });
  }, [baseVer, knowledge, siteLat, siteLng]);

  return (
    <section className="card confirm-card" data-testid="step9-fixes-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>
            {t.fixesHeading} {latestVersion ? `(v${latestVersion.versionNumber})` : ''}
          </h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            {t.fixesIntro}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {versions.length > 1 && latestVersion && (
            <button
              type="button"
              className="btn btn-inline btn-secondary"
              disabled={busyFix}
              onClick={onUndoLastVersion}
              data-testid="undo-last-fix-btn"
            >
              {t.undoLastFixBtn}
            </button>
          )}
          {shownProposals.length > 0 && (
            <button
              type="button"
              className="btn btn-inline"
              disabled={phrasingBusy || busyFix}
              onClick={handlePolishProposals}
              data-testid="polish-proposals-btn"
            >
              {phrasingBusy ? t.polishingProposalsBtn : t.polishProposalsBtn}
            </button>
          )}
        </div>
      </div>

      {!latestVersion ? (
        <div className="warning-box" data-testid="step9-locked-card">
          {t.fixesLockedBanner}
        </div>
      ) : (
        <>
          {lastRerunBanner && (
            <div className="success-box" data-testid="fix-rerun-banner">
              {t.allChecksReranMsg} — <strong>{lastRerunBanner}</strong>
            </div>
          )}

          {regressions.length > 0 && (
            <div className="error-box" data-testid="fix-regression-alert">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <strong>{t.regressionAlertPrefix}</strong>{' '}
                  {regressions.map((r) => r.plainReason).join(' ')}
                </div>
                {versions.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-inline btn-secondary"
                    disabled={busyFix}
                    onClick={onUndoLastVersion}
                    data-testid="undo-regression-btn"
                  >
                    {t.undoLastFixBtn}
                  </button>
                )}
              </div>
            </div>
          )}

          {shownProposals.length === 0 ? (
            <div className="info-box" data-testid="no-proposals-box">
              {t.noProposalsClearMsg}
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              {shownProposals.map((prop) => (
                <div
                  key={prop.proposalId}
                  className={`item-editor-card ${
                    prop.structuralAskEngineer
                      ? ''
                      : prop.status === 'rejected'
                        ? ''
                        : 'selected-room'
                  }`}
                  style={
                    prop.status === 'rejected'
                      ? { opacity: 0.72, background: '#f1f5f9' }
                      : prop.structuralAskEngineer
                        ? { borderColor: '#f59e0b', background: '#fffbeb' }
                        : undefined
                  }
                  data-testid="fix-proposal-card"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <strong>{prop.title}</strong>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {prop.structuralAskEngineer ? (
                        <span className="badge badge-warn" data-testid="structural-talk-badge">
                          {t.talkToEngineerBadge}
                        </span>
                      ) : prop.status === 'rejected' ? (
                        <span className="badge" data-testid="rejected-fix-badge">
                          {t.fixRejectedBadge}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-inline"
                            disabled={busyFix}
                            onClick={() => onAcceptProposal(prop)}
                            data-testid={`accept-fix-${prop.proposalId}`}
                          >
                            {t.acceptFixBtn}
                          </button>
                          <button
                            type="button"
                            className="btn btn-inline btn-secondary"
                            disabled={busyFix}
                            onClick={() => onRejectProposal(prop)}
                            data-testid={`reject-fix-${prop.proposalId}`}
                          >
                            {t.rejectFixBtn}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <p style={{ margin: '8px 0 0', fontSize: '0.92rem' }}>{prop.reason}</p>
                </div>
              ))}
            </div>
          )}

          {/* Immutable Version History & Side-by-Side Comparison */}
          <div className="item-editor-card" style={{ marginTop: 16, background: '#fff' }} data-testid="version-compare-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <strong>
                  {t.compareVersionsHeading} ({versions.length})
                </strong>
                <div className="muted" style={{ fontSize: '0.84rem' }}>
                  {t.originalKeptNote}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-inline btn-secondary"
                onClick={() => setShowVersionHistory(!isHistoryOpen)}
                data-testid="toggle-version-history-btn"
              >
                {isHistoryOpen ? t.closeBtn : `${t.compareVersionsHeading} (${versions.length})`}
              </button>
            </div>

            {isHistoryOpen && (
              <>
                <div style={{ marginTop: 10 }}>
              {versions.map((v) => (
                <div key={v.versionId} className="version-row" data-testid="fix-version-history-row">
                  <div>
                    <strong>v{v.versionNumber}</strong> — {v.reason}{' '}
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      ({v.source}
                      {v.parentVersionId ? ` | parent: ${v.parentVersionId.split('_')[0]}` : ' | original'})
                    </span>
                  </div>
                  <span className="badge badge-ok">{t.confirmedOwnerBadge}</span>
                </div>
              ))}
            </div>

            {versions.length >= 2 && baseVer && targetVer && (
              <div style={{ marginTop: 14 }}>
                <div className="field-grid-3">
                  <div>
                    <label className="field-label" style={{ marginTop: 0 }} htmlFor="compare-base-select">
                      {t.compareBaseLabel}
                    </label>
                    <select
                      id="compare-base-select"
                      className="input-text"
                      value={baseVer.versionId}
                      onChange={(e) => setCompareBaseId(e.target.value)}
                      data-testid="compare-base-select"
                    >
                      {versions.map((v) => (
                        <option key={v.versionId} value={v.versionId}>
                          v{v.versionNumber} — {v.reason.slice(0, 42)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" style={{ marginTop: 0 }} htmlFor="compare-target-select">
                      {t.compareTargetLabel}
                    </label>
                    <select
                      id="compare-target-select"
                      className="input-text"
                      value={targetVer.versionId}
                      onChange={(e) => setCompareTargetId(e.target.value)}
                      data-testid="compare-target-select"
                    >
                      {versions.map((v) => (
                        <option key={v.versionId} value={v.versionId}>
                          v{v.versionNumber} — {v.reason.slice(0, 42)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="muted" style={{ fontSize: '0.86rem' }}>
                    {inspectSummary && (
                      <>
                        v{baseVer.versionNumber}: {inspectSummary.counts.mustFix} {t.labelMustFix},{' '}
                        {inspectSummary.counts.looksFine} {t.labelLooksFine}
                      </>
                    )}
                  </div>
                </div>

                {diffs.length === 0 ? (
                  <p className="muted" style={{ margin: '10px 0 0', fontSize: '0.9rem' }}>
                    {t.compareNoDiffMsg}
                  </p>
                ) : (
                  <div style={{ marginTop: 10 }} data-testid="version-diffs-list">
                    {diffs.map((d, idx) => (
                      <div key={idx} className="version-row" style={{ background: '#eff6ff' }}>
                        <span>
                          <strong>{d.item}</strong> ({d.field})
                        </span>
                        <span>
                          v{baseVer.versionNumber}: <strong>{d.before}</strong> → v{targetVer.versionNumber}:{' '}
                          <strong>{d.after}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
