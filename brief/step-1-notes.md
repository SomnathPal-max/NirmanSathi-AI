# Step 1 Notes — The Data Contract

- **Built:** Created `contract/DATA_CONTRACT.md` (plain-language data specification covering projects, files, `PlanData`, immutable `PlanVersion`, 4-part `Finding`, `SiteStudy` with Option 1 `mustCheck` environment notes, `FixProposal`, `SharePacket`, `DailyUsageCounter`, approved limits, and `KnowledgeRuleEntry`), `contract/types.ts`, `contract/validators.ts` (zero-dependency runtime guards for plausible positive metre dimensions, unchanged finding numbers/sources, and banned words), and `tests/contract.test.ts`.
- **Verified:** Ran `tsc --noEmit` and `vitest run` (`tests/contract.test.ts` + `tests/day0.test.ts`).
- **Open / Needs Owner:**
  1. Owner to review `contract/DATA_CONTRACT.md` and confirm every field name and unit (`m`, `sq m`) is clear.
  2. Still open from Day 0 before D5 & Step 5: confirm live Firestore **Save & Read** on `https://nirmansathi-ai.onrender.com/`, add `samples/plan-data.txt` + `samples/answer-key.txt`, and share D6 Hindi/Bengali Live voice notes.
