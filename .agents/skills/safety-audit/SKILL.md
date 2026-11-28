---
name: safety-audit
description: >-
  Run (/safety-audit) to scan all owner-facing screens, translations, and code
  for banned words, missing sources/units, hard-coded results, sample data left
  inside the app, fake delays, or exposed secrets.
---

# /safety-audit — NirmanSathi Safety & Real-Only Audit

Scan the repository (`app/`, `server/`, `rule-engine/`, `viewer-3d/`, `contract/`) and verify every rule from `requirements.md` §3, §7, §8 and `design.md` §13, §15:

1. **Banned words scan** across all owner-facing text and translation files (`en`, `hi`, `bn`):
   - Flag any occurrence of `approved`, `safe`, `compliant`, `certified`, `accurate` (case-insensitive) and Hindi/Bengali equivalents in owner-facing claims.
2. **Required safety wording:**
   - Verify the first screen includes the consent notice (including Google free-tier product-improvement disclosure and deletion notice) and: `"A second opinion, not an approval. Structural safety and approval stay with your licensed engineer and the city."`
   - Verify every finding has all 4 parts (label, reason, source document + clause, builder question).
   - Verify measurements always display units (`m`, `sq m`, `metres`, `square metres`).
   - Verify site results say `"hints from your photos and answers"` and fly-through says `"preview walkthrough"`.
   - Verify Open-Meteo displays its credit link (`https://open-meteo.com/`).
3. **Real-only & security scan:**
   - Flag any hard-coded findings/AI answers, embedded sample plans/data inside `app/` or `server/`, fake `setTimeout` delays, or `"coming soon"` buttons.
   - Flag any API keys, private credentials, or plan/photo payloads written to logs or browser bundles.
4. Report every hit with file path and line number, and fix all findings before marking clean.
