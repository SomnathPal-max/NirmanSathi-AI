---
name: finding-writer
description: >-
  Load when converting rule-engine results into four-part owner-facing findings
  in English, Hindi, or Bengali, or when building the template fallback and wording checks.
---

# Finding Writer Skill

Use this skill when generating, validating, translating, or displaying findings.

## Four Required Parts on Every Finding

1. **Label:** `Must fix`, `Ask engineer`, or `Looks fine`.
2. **Plain reason:** Short, clear explanation written as questions/observations, never accusations.
3. **Source document:** Exact document name and clause number from `knowledge/` (kept in its original title alongside any translation).
4. **Builder question:** A polite question the owner can ask the builder.

Also include one short positive line stating what the plan does well.

## AI Phrasing + Deterministic Verification

- A free Gemini Flash model may rewrite a deterministic check result into friendly words in the owner's selected language (English, Hindi, or Bengali).
- Pass the exact confirmed numbers, units (`metres`, `square metres`), label, and source to the model and instruct it not to alter them or invent facts.
- **Validate the AI reply in plain code before saving/displaying:**
  1. All input numbers and units appear unchanged.
  2. The source document name and clause appear unchanged.
  3. The label is unchanged.
  4. None of the banned words appear: `approved`, `safe`, `compliant`, `certified`, `accurate` (and equivalents).
- **Template fallback:** If the AI call fails, times out, hits quota, or fails validation, render deterministic **template wording** built from the real numbers and source. Never show a blank screen or fake text.
- Persist findings per version in Firestore so they survive refresh and cross-device sign-in.
