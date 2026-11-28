import React, { useMemo } from 'react';
import type { Finding, FindingLabel, PlanVersion } from '../../contract/types';
import { runDeterministicRuleChecks } from '../../rule-engine/checks';
import { loadKnowledgeSetInBrowser } from '../../rule-engine/knowledgeBrowser';
import type { Copy } from '../i18n';

interface RuleCheckPanelProps {
  t: Copy;
  latestConfirmedVersion: PlanVersion | null;
  areaQuery: string;
}

const LABEL_RANK: Record<FindingLabel, number> = {
  'Must fix': 0,
  'Ask engineer': 1,
  'Looks fine': 2
};

function translatedLabel(label: FindingLabel, t: Copy): string {
  if (label === 'Must fix') return t.labelMustFix;
  if (label === 'Ask engineer') return t.labelAskEngineer;
  return t.labelLooksFine;
}

function labelBadgeClass(label: FindingLabel): string {
  if (label === 'Must fix') return 'badge conf-low';
  if (label === 'Ask engineer') return 'badge badge-warn';
  return 'badge badge-ok';
}

/** Deterministic six-check display card unlocked only after Owner confirms PlanData (Step 5). */
export function RuleCheckPanel({
  t,
  latestConfirmedVersion,
  areaQuery
}: RuleCheckPanelProps) {
  const summary = useMemo(() => {
    if (!latestConfirmedVersion || !latestConfirmedVersion.confirmedByOwner) return null;
    const knowledge = loadKnowledgeSetInBrowser(areaQuery || latestConfirmedVersion.planData.areaContext);
    return runDeterministicRuleChecks(latestConfirmedVersion, knowledge, {
      locationLabel: areaQuery || latestConfirmedVersion.planData.areaContext || 'Kolkata'
    });
  }, [latestConfirmedVersion, areaQuery]);

  const sortedFindings: Finding[] = useMemo(() => {
    if (!summary) return [];
    return [...summary.findings].sort(
      (a, b) => LABEL_RANK[a.label] - LABEL_RANK[b.label]
    );
  }, [summary]);

  return (
    <section className="card confirm-card" data-testid="step5-checks-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>
          {t.checksHeading}
          {latestConfirmedVersion ? ` (v${latestConfirmedVersion.versionNumber})` : ''}
        </h2>
        {summary && (
          <span className="muted" data-testid="checks-area-label">
            {t.checksAreaLabel}:{' '}
            <strong>
              {summary.areaFound ? summary.areaLabel : `Ask your municipality (${summary.areaLabel})`}
            </strong>
          </span>
        )}
      </div>

      {!summary ? (
        <div className="warning-box" data-testid="step5-locked-card">
          {t.checksLockedBanner}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }} data-testid="checks-summary-counts">
            <span className="badge conf-low">
              {t.labelMustFix}: {summary.counts.mustFix}
            </span>
            <span className="badge badge-warn">
              {t.labelAskEngineer}: {summary.counts.askEngineer}
            </span>
            <span className="badge badge-ok">
              {t.labelLooksFine}: {summary.counts.looksFine}
            </span>
          </div>

          <div style={{ marginTop: 12 }}>
            {sortedFindings.map((finding) => (
              <div
                key={finding.findingId}
                className={`item-editor-card ${finding.label === 'Must fix' ? 'conf-low' : ''}`}
                data-testid="rule-check-card"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={labelBadgeClass(finding.label)}>{translatedLabel(finding.label, t)}</span>
                  <span className="muted" style={{ fontSize: '0.84rem' }}>
                    {finding.checkName.replace(/_/g, ' ')}
                  </span>
                </div>
                <p style={{ margin: '8px 0 6px' }}>{finding.plainReason}</p>
                <div className="muted" style={{ fontSize: '0.86rem' }}>
                  <strong>{t.sourcePrefix}:</strong> {finding.sourceDocument} — {finding.sourceClause}
                </div>
                <div style={{ marginTop: 6, fontSize: '0.92rem' }}>
                  <strong>{t.builderQuestionPrefix}:</strong> {finding.builderQuestion}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
