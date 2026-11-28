---
name: rule-checks
description: >-
  Load when writing, updating, or testing the deterministic rule engine or any
  of the six building checks against the knowledge folder.
---

# Rule Checks Skill

Use this skill when working in `rule-engine/` or wiring checks into `server/` and `app/`.

## Core Constraints

- **No AI inside `rule-engine/`.** Plain deterministic code only: same confirmed plan data + same `knowledge/` files must give identical output in both `server/` and browser `app/`.
- **Single source of truth for rules:** Read all thresholds, ratios, units, document names, and clause numbers strictly from `knowledge/`. Never hard-code a rule number. If a needed rule value is missing from `knowledge/`, output `"Ask your municipality"`.
- **Structural boundary:** Never check or pronounce on structural strength; structural items always get the label **Ask engineer**.

## The Six Checks

1. **Room minimum area and width:** Compare each room's area (sq m) and shorter side (m) against `knowledge/` minimums by room type.
2. **Window area vs. floor area (light & air):** Sum areas of windows opening to the outside or an open shaft per habitable room and compare against the required ratio in `knowledge/`.
3. **Bathroom and kitchen ventilation:** Verify each bathroom and kitchen has an opening to outside air or a shaft meeting the minimum size in `knowledge/`.
4. **Stair width, riser height, and tread depth:** Compare stair dimensions against `knowledge/`. If a multi-floor plan lacks a staircase, ask the owner.
5. **Setbacks:** Compute gaps between the building outline and plot boundary on front, sides, and rear; compare against `knowledge/` values for plot size and building height.
6. **Window direction and sun:** Use SunCalc (pinned version; verify degree/radian and North/South azimuth convention) with plot coordinates and date plus north direction and wall side. Sun observations are **hints**, never `Must fix` unless a written rule in `knowledge/` requires it.

## Output Rules

- Labels: **Must fix** (written rule clearly broken by confirmed numbers), **Ask engineer** (structural or missing/doubtful data), **Looks fine** (passed check, still shown with source).
- Any check that cannot run due to missing data must state why and cite what is missing.
- Write unit tests from the Owner's `samples/` answer key without modifying `samples/`.
