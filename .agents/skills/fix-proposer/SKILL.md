---
name: fix-proposer
description: >-
  Load when generating fix proposals from findings, handling owner accept/reject,
  creating immutable plan versions, re-running all six checks, or implementing undo/compare.
---

# Fix Proposer Skill

Use this skill when implementing Feature 7 (`rule-engine/`, `server/`, `app/`).

## Proposal Rules

1. **One change per proposal:** Each proposal modifies a single concrete non-structural item (e.g., widening a window by `0.4 m` to meet the light ratio in `knowledge/`), computed deterministically from the rule—never guessed by AI.
2. **Reason in plain words:** AI may help phrase the reason using the same verification checks as `finding-writer` (numbers, units, source intact; no banned words; template fallback on failure).
3. **Never propose structural changes:** Anything touching walls, beams, columns, slabs, or structure is never proposed as a fix; show `"Talk to your engineer"`.

## Version Lifecycle

- **Immutable versions:** Never overwrite or mutate a saved version.
- **Accept:** Create a new version (`parentVersionId` pointing to the prior version) with the single confirmed change applied, then **immediately re-run all six checks** so no fix silently breaks another check.
- If a fix introduces a new problem, highlight it at once and offer **Undo** (which steps back to the earlier version or creates a revert version pointing to the prior state without erasing history).
- **Reject:** Record only that the proposal was rejected; do not alter plan data.
- **Compare:** Allow the owner to open any older version and compare it against the current version.
