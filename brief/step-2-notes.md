# Step 2 Notes — App Shell and Limits Base

- **Built:** Full-screen laptop app shell (`app/App.tsx`, `app/i18n.ts`, `app/styles.css`), consent & safety gate on first screen, EN/HI/BN language switching persisted locally + in Firestore session metadata, Firestore project CRUD + daily allowance helpers (`app/lib/projects.ts`, `app/lib/limits.ts`), `GET /api/limits` (`server/index.ts`), and updated deny-by-default `firestore.rules` (authored via `firestore-rules-author`) for `sessions/{sessionId}/meta`, `projects`, and `dailyCounters`.
- **Verified:**
  - `tsc --noEmit`: 0 errors.
  - `vitest run`: **16/16 tests passed** (`tests/contract.test.ts` 5, `tests/step2.test.ts` 4, `tests/day0.test.ts` 7).
  - `vite build`: succeeded (`4.63s`).
  - Playwright `1440×900` laptop walkthrough (`tests/verify-step2-browser.mjs`): 0 console/page errors; consent gate blocks workspace until accepted; EN/HI/BN translate cleanly; project workspace & honest local Firebase notice verified (`step2-consent-en/hi/bn.png`, `step2-workspace-en.png`, `step2-session-recording.webm`).
- **Still Open / Needs Owner:**
  1. Publish updated `firestore.rules` in Firebase Console (`Cloud Firestore → Rules`) and push/deploy Step 2 to Render (`https://nirmansathi-ai.onrender.com/`) to test live project persistence & `maxProjects = 3` limit against live Firestore.
  2. Before Step 5 & D5: provide `samples/plan-data.txt`, `samples/answer-key.txt`, and D6 Hindi/Bengali Live voice notes.
