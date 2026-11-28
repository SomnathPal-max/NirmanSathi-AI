# NirmanSathi Data Contract (Step 1)

This one-page agreement defines every data shape shared between the browser (`app/`), server (`server/`), deterministic rule checks (`rule-engine/`), and 3D viewer (`viewer-3d/`). All lengths are in **metres (`m`)** and all areas are in **square metres (`sq m`)**.

---

## 1. Limits & Daily Counters (`ProjectLimits`, `DailyUsageCounter`)
Approved free-tier caps per session/owner:
- **Projects:** `3` max
- **Plan pages per project:** `6` max (`<= 720 KB` Base64 per shrunk page doc inside Firestore's `1 MiB` limit)
- **Site photos per project:** `8` max (unless Owner raises to `10` for all photo checklist slots; `<= 720 KB` Base64 each)
- **Daily AI allowance:** `3` plan readings/day, `3` voice walks/day, `15` finding-wording calls/day, `1` Open-Meteo lookup per project per day (`dateKey`: `YYYY-MM-DD`).

---

## 2. Project & Plan Files (`ProjectRecord`, `PlanFileRecord`)
- **Project:** `projectId`, `sessionId`, `title`, `city`, `uploadLocation` (optional city/area entered at upload/read time so AI and rules know which area's rules apply), `needs` (`plotSizeSqM`, `floors`, `budgetInr`, `familySize`), `builderNotes`, `currentVersionId`, `createdAt`, `updatedAt`.
- **Plan File:** `fileId`, `pageNumber`, `mimeType`, `originalBytes`, `shrunkBytes`, `widthPx`, `heightPx`, `dataUrl` (shrunk image stored in Firestore subcollection).

---

## 3. Plan Data (`PlanData` — Extracted by AI, Confirmed by Owner)
Every extracted item carries `confidence` (`"high" | "medium" | "low"`). Unclear items are set to `null` or `"unknown"` and listed in `unknownItems`—never guessed.
- **Plot (`plot`):** `widthM`, `depthM`, `areaSqM`, optional `outlinePointsM` (`{ xM, yM }[]`), `confidence`.
- **Building Outline (`buildingOutline`):** `widthM`, `depthM`, `footprintSqM`, `buildingHeightM` (optional; falls back to `2.90 m` from `knowledge/` for 3D if missing), `setbacksM` (`frontM`, `rearM`, `leftSideM`, `rightSideM`), `confidence`.
- **Rooms (`rooms[]`):** `roomId`, `name`, `roomType` (`habitable | bedroom | living | dining | kitchen | kitchen_dining | pantry | bathroom | wc | bathroom_wc | store | utility | porch | corridor | garage | other`), `floorNumber`, `widthM`, `lengthM`, `areaSqM`, `ceilingHeightM` (optional), `boundsM` (`{ xM, yM, widthM, lengthM }` for plan overlay and 3D), `confidence`.
- **Doors (`doors[]`):** `doorId`, `roomId`, `wallSide` (`N | E | S | W | internal | unknown`), `widthM`, `heightM`, `positionRatio` (`0..1` along wall for 3D cutout), `confidence`.
- **Windows (`windows[]`):** `windowId`, `roomId`, `wallSide` (`N | E | S | W | internal | unknown`), `opensTo` (`exterior | shaft | internal | unknown`), `widthM`, `heightM`, `sillHeightM`, `areaSqM`, `positionRatio`, `confidence`.
- **Stairs (`stairs[]`):** `stairId`, `widthM`, `riserM`, `treadM`, `headroomM`, `confidence`.
- **North Direction (`northDirectionDeg`):** clockwise degrees (`0` = top of plan, `90` = right, `180` = bottom, `270` = left), or `null` when missing; plus `northConfidence`.
- **Metadata:** `floorsCount`, `areaContext` (optional location string), `unknownItems[]`.

---

## 4. Plan Version (`PlanVersion` — Immutable)
Never edited after saving; fixes create a new version pointing to the previous one:
- `versionId`, `versionNumber`, `parentVersionId` (`null` on first version), `source` (`"ai_reading" | "owner_confirmation" | "accepted_fix" | "undo_revert"`), `confirmedByOwner` (`boolean` — nothing proceeds until `true`), `reason`, `planData`, `createdAt`.

---

## 5. Finding (`Finding` — Always Four Parts)
1. **Label (`label`):** `"Must fix" | "Ask engineer" | "Looks fine"`
2. **Plain reason (`plainReason`):** gentle explanation (AI-worded with deterministic verification, or template wording on fallback). Never contains `approved`, `safe`, `compliant`, `certified`, or `accurate`.
3. **Source (`sourceDocument`, `sourceClause`):** exact file/rule reference from `knowledge/` (or `"Ask your municipality"` if a needed rule value is missing).
4. **Builder question (`builderQuestion`):** polite question for the builder.
Also stores `findingId`, `versionId`, `checkName`, `numbersUsed` (with units), `positiveNote`, `language` (`en | hi | bn`), and `siteHintNotes[]`.

---

## 6. Site Study (`SiteStudy`)
All site conclusions are worded strictly as `"hints from your photos and answers"`.
- **Photos (`photos[]`):** `photoId`, `slot` (`north_side | east_side | south_side | west_side | road | neighbours | tall_buildings | trees | monsoon_water_marks | compass`), `dataUrl`, `bytes`, `capturedAt`.
- **Quick Questions (`quickAnswers`):** `monsoonWaterLogging` (`yes | no | unknown`), `roadNoisy` (`yes | no | unknown`), `windDirection` (`N | NE | E | SE | S | SW | W | NW | unknown`).
- **Extra Environment Notes (`environmentNotes[]`):** `noteId`, `text`, **`mustCheck` (`boolean`)** — notes toggled `mustCheck: true` are guaranteed to appear in the findings.
- **Location & Hints:** `location` (`lat`, `lng`, `placeName`, `source`), `airHint` (`pm2_5`, `pm10`, `europeanAqi`, `usAqi`, `fetchedAt`, `creditUrl: "https://open-meteo.com/"`), `sunSummary` (SunCalc values), `voiceNotes[]`, `siteHints[]`.

---

## 7. Fix Proposal (`FixProposal`)
- `proposalId`, `versionId`, `findingId`, `structuralAskEngineer` (`boolean` — structural items show `"Talk to your engineer"` instead of proposing wall edits), `title`, `reason`, `change` (`targetType`, `targetId`, `field`, `oldValue`, `newValue`, `unit`), `status` (`"proposed" | "accepted" | "rejected"`).

---

## 8. Share Packet (`SharePacket`)
- `token` (long random unguessable string), `projectId`, `active` (`boolean` — revocable anytime), `snapshot` (`projectTitle`, `versionNumber`, `planData`, `findings`, `builderQuestions`, `siteStudySummary`, `language`), `createdAt`, `updatedAt`.

---

## 9. Knowledge Rule Entry Layout (`KnowledgeRuleEntry`)
Stored as plain text/Markdown files inside `knowledge/<area>/`:
- `ruleId`, `area` (e.g., `"kolkata"`), `checkType` (`room_size | light_and_air | ventilation | stairs | setbacks | default_height`), `subject` (e.g., `"habitable_room"`), `thresholds` (numeric values + `unit`: `m | sq m | ratio | percent`), `document`, `clause`, `advisoryOnly` (`boolean`).
