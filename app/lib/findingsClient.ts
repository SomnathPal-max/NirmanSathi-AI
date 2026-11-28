import type { Finding, Lang } from '../../contract/types';
import { formatFindingsWithTemplate } from '../../rule-engine/findingTemplates';

export interface PhraseFindingsClientResult {
  usedFallback: boolean;
  modelUsed: string | null;
  fallbackReason: string | null;
  findings: Finding[];
}

/**
 * Calls POST /api/phrase-findings and guarantees localized template findings
 * if the server fails, returns non-200, or is unreachable (never throws an error page).
 */
export async function requestFriendlyFindings(
  findings: Finding[],
  language: Lang
): Promise<PhraseFindingsClientResult> {
  const templateFallback = formatFindingsWithTemplate(findings, language);
  if (findings.length === 0) {
    return { usedFallback: false, modelUsed: null, fallbackReason: null, findings: [] };
  }

  try {
    const res = await fetch('/api/phrase-findings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ findings, language })
    });
    if (!res.ok) {
      return {
        usedFallback: true,
        modelUsed: null,
        fallbackReason: `HTTP ${res.status}`,
        findings: templateFallback
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      usedFallback?: boolean;
      modelUsed?: string | null;
      fallbackReason?: string | null;
      findings?: Finding[];
    };
    if (!data?.ok || !Array.isArray(data.findings) || data.findings.length === 0) {
      return {
        usedFallback: true,
        modelUsed: null,
        fallbackReason: data?.fallbackReason || 'INVALID_RESPONSE',
        findings: templateFallback
      };
    }
    return {
      usedFallback: Boolean(data.usedFallback),
      modelUsed: data.modelUsed ?? null,
      fallbackReason: data.fallbackReason ?? null,
      findings: data.findings
    };
  } catch (err) {
    return {
      usedFallback: true,
      modelUsed: null,
      fallbackReason: err instanceof Error ? err.message : 'NETWORK_ERROR',
      findings: templateFallback
    };
  }
}
