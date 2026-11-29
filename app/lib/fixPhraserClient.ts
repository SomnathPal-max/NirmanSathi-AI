import type { FixProposal, Lang } from '../../contract/types';

export async function requestFriendlyProposals(
  proposals: FixProposal[],
  language: Lang
): Promise<{ ok: true; usedFallback: boolean; proposals: FixProposal[] }> {
  try {
    const res = await fetch('/api/phrase-proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proposals, language })
    });
    if (!res.ok) {
      return { ok: true, usedFallback: true, proposals };
    }
    return res.json();
  } catch {
    return { ok: true, usedFallback: true, proposals };
  }
}
