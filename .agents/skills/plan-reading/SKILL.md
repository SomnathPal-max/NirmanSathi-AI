---
name: plan-reading
description: >-
  Load when a floor plan drawing (PDF or photo) must be extracted into structured
  plan data, validated on the server, or presented on the owner confirmation screen.
---

# Plan Reading Skill

Use this skill whenever building or modifying plan extraction (`server/`), schema validation, or the confirm-plan UI (`app/`).

## Rules & Requirements

1. **Free model only:** Use the winning free Gemini model chosen in Day 0 (D5) from `brief/`. Never use paid-only Pro models or deprecated legacy models without Owner approval.
2. **Structured output + optional location context:** Pass the owner's optional location (city/area) alongside the plan drawing so the model understands local area conventions, and request strict JSON conforming to the **plan data** contract in `contract/` (`plot`, `buildingOutline`, `rooms`, `sizes`, `doors`, `windows`, `wallSides`, `stairs`, `northDirection`, `confidence` marks).
3. **Say `"unknown"`, never guess:** Instruct the model to output `"unknown"` / `null` instead of guessing unclear dimensions, room labels, or north direction, and list unreadable items.
4. **Confidence marks:** Every extracted item must carry `high`, `medium`, or `low` confidence.
5. **Server validation:** Verify required fields exist, sizes are plausible positive numbers in **metres**, and no room has zero size. On failure, reject the AI payload and show `"We could not read this page clearly"` with a retry button.
6. **Confirm before proceeding:**
   - Draw extracted rooms, sizes, doors, and windows back over the owner's shrunk plan image.
   - Surface and ask about `low`-confidence and `"unknown"` items first.
   - Ask for north direction (or offer phone compass) if no north arrow was read.
   - **Nothing moves forward** until the owner taps **Confirm**, saving an immutable `"confirmed by owner"` version.
   - All downstream checks, fixes, and 3D views read **only** from owner-confirmed data.
