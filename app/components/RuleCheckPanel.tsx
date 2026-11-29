import React, { useMemo, useState } from 'react';
import type { Finding, FindingLabel, Lang, PlanVersion, SiteStudy } from '../../contract/types';
import { runDeterministicRuleChecks } from '../../rule-engine/checks';
import {
  collectBuilderQuestions,
  formatFindingsWithTemplate,
  summarizePlanStrengths
} from '../../rule-engine/findingTemplates';
import { loadKnowledgeSetInBrowser } from '../../rule-engine/knowledgeBrowser';
import { applySiteStudyToFindings } from '../../rule-engine/siteHints';
import type { Copy } from '../i18n';
import { formatLimitOrErrorMessage } from '../lib/limits';

interface RuleCheckPanelProps {
  t: Copy;
  lang: Lang;
  latestConfirmedVersion: PlanVersion | null;
  areaQuery: string;
  persistedFindings: Finding[];
  siteStudy?: SiteStudy | null;
  phrasingBusy: boolean;
  findingsNoticeKind: 'template' | 'ai' | 'limit_template';
  findingsAiUsed: boolean;
  onPolishFindings: (baseFindings: Finding[]) => void;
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

/** Deterministic checks -> localized four-part findings, AI polish/template fallback, and builder checklist (Step 5 & Step 6). */
export function RuleCheckPanel({
  t,
  lang,
  latestConfirmedVersion,
  areaQuery,
  persistedFindings,
  siteStudy = null,
  phrasingBusy,
  findingsNoticeKind,
  findingsAiUsed,
  onPolishFindings
}: RuleCheckPanelProps) {
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const summary = useMemo(() => {
    if (!latestConfirmedVersion || !latestConfirmedVersion.confirmedByOwner) return null;
    const knowledge = loadKnowledgeSetInBrowser(areaQuery || latestConfirmedVersion.planData.areaContext);
    return runDeterministicRuleChecks(latestConfirmedVersion, knowledge, {
      locationLabel: siteStudy?.location?.placeName || areaQuery || latestConfirmedVersion.planData.areaContext || 'Kolkata',
      lat: siteStudy?.location?.lat,
      lng: siteStudy?.location?.lng
    });
  }, [latestConfirmedVersion, areaQuery, siteStudy?.location?.lat, siteStudy?.location?.lng, siteStudy?.location?.placeName]);

  const templateFindings: Finding[] = useMemo(() => {
    if (!summary) return [];
    return formatFindingsWithTemplate(summary.findings, lang);
  }, [summary, lang]);

  const activeFindings: Finding[] = useMemo(() => {
    if (!summary || !latestConfirmedVersion) return [];
    const persistedMatches =
      persistedFindings.length === summary.findings.length &&
      persistedFindings.every((pf, idx) => {
        const base = summary.findings[idx];
        return (
          base &&
          pf.versionId === latestConfirmedVersion.versionId &&
          pf.language === lang &&
          pf.numbersUsed.length === base.numbersUsed.length &&
          pf.numbersUsed.every((m, mi) => m.value === base.numbersUsed[mi]?.value)
        );
      });
    const chosen = persistedMatches ? persistedFindings : templateFindings;
    const withSite = siteStudy
      ? applySiteStudyToFindings(chosen, siteStudy, latestConfirmedVersion.planData, lang)
      : chosen;
    return [...withSite].sort((a, b) => LABEL_RANK[a.label] - LABEL_RANK[b.label]);
  }, [summary, latestConfirmedVersion, persistedFindings, templateFindings, siteStudy, lang]);

  const activeCounts = useMemo(
    () => ({
      mustFix: activeFindings.filter((f) => f.label === 'Must fix').length,
      askEngineer: activeFindings.filter((f) => f.label === 'Ask engineer').length,
      looksFine: activeFindings.filter((f) => f.label === 'Looks fine').length
    }),
    [activeFindings]
  );

  const strengths = useMemo(
    () => summarizePlanStrengths(activeFindings, lang),
    [activeFindings, lang]
  );

  const builderChecklist = useMemo(
    () => collectBuilderQuestions(activeFindings),
    [activeFindings]
  );

  async function handleCopyQuestions() {
    const lines = builderChecklist.map(
      (q, i) => `${i + 1}. [${translatedLabel(q.label, t)}] ${q.question} (${q.source})`
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedQuestions(true);
      window.setTimeout(() => setCopiedQuestions(false), 2500);
    } catch {
      // Clipboard may be unavailable on non-HTTPS or headless context
    }
  }

  return (
    <section className="card confirm-card" data-testid="step5-checks-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>
          {t.checksHeading}
          {latestConfirmedVersion ? ` (v${latestConfirmedVersion.versionNumber})` : ''}
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {summary && (
            <span className="muted" data-testid="checks-area-label">
              {t.checksAreaLabel}:{' '}
              <strong>
                {summary.areaFound ? summary.areaLabel : `Ask your municipality (${summary.areaLabel})`}
              </strong>
            </span>
          )}
          {summary && (
            <button
              type="button"
              className="btn btn-inline"
              onClick={() => onPolishFindings(summary.findings)}
              disabled={phrasingBusy}
              data-testid="polish-findings-btn"
            >
              {phrasingBusy ? t.polishingFindingsBtn : t.polishFindingsBtn}
            </button>
          )}
        </div>
      </div>

      {!summary ? (
        <div className="warning-box" data-testid="step5-locked-card">
          {t.checksLockedBanner}
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }} data-testid="checks-summary-counts">
            <span className="badge conf-low">
              {t.labelMustFix}: {activeCounts.mustFix}
            </span>
            <span className="badge badge-warn">
              {t.labelAskEngineer}: {activeCounts.askEngineer}
            </span>
            <span className="badge badge-ok">
              {t.labelLooksFine}: {activeCounts.looksFine}
            </span>
          </div>

          <div
            className={findingsAiUsed ? 'info-box' : 'warning-box'}
            data-testid="findings-mode-notice"
          >
            {findingsNoticeKind === 'ai'
              ? t.aiWordingNotice
              : findingsNoticeKind === 'limit_template'
                ? `${formatLimitOrErrorMessage('owner_daily_limit', lang)} ${t.templateFallbackNotice}`
                : t.templateFallbackNotice}
          </div>

          <div className="success-box" data-testid="positive-summary-box">
            <strong>{strengths.headline}</strong>
            <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
              {strengths.highlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div style={{ marginTop: 12 }}>
            {activeFindings.map((finding) => (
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

          <div className="item-editor-card" style={{ marginTop: 16 }} data-testid="builder-questions-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong>
                {t.builderChecklistHeading} ({builderChecklist.length})
              </strong>
              <button
                type="button"
                className="btn btn-secondary btn-inline"
                onClick={handleCopyQuestions}
                data-testid="copy-questions-btn"
              >
                {copiedQuestions ? t.copiedQuestionsMsg : t.copyQuestionsBtn}
              </button>
            </div>
            <ol style={{ margin: '10px 0 0 20px', padding: 0 }}>
              {builderChecklist.map((item) => (
                <li key={`bq_${item.findingId}`} style={{ marginBottom: 6, fontSize: '0.92rem' }}>
                  <span className={labelBadgeClass(item.label)} style={{ marginRight: 8 }}>
                    {translatedLabel(item.label, t)}
                  </span>
                  {item.question}{' '}
                  <span className="muted" style={{ fontSize: '0.82rem' }}>
                    ({item.source})
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
