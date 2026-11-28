# Day 0 Notes — Render + Firebase Verified, Rules & Sample PDF Added

- **Built & Updated:**
  - Updated specs (`requirements.md`, `design.md`, `tasks.md` + `brief/` copies), `/prepare-publish`, `brief/research-day0.md`, and `app/i18n.ts` from Google Cloud Starter Tier to **Render Free Web Service + Firebase Spark Plan**.
  - Recorded Owner's approved limits (`3` projects, `6` pages/project, `8` photos/project, `3` AI plan readings/day, `3` voice walks/day) and live AI Studio rate limits in `brief/rate-limits.md`.
  - Saved Owner-approved rule files (`kmc-building-rules-2009.md`, `nbc-2016-part3.md`, `eco-niwas-samhita-part1.md`) in `knowledge/kolkata/` with `2.90 m` fallback floor height.
  - Saved the Owner's uploaded blueprint PDF as `samples/sample-plan.pdf`.
- **Verified:**
  - Live Render deployment `https://nirmansathi-ai.onrender.com/` verified by Owner screenshot showing `Server health: Ready`, `Firebase config: Ready (nirmansathi-ai)`, and `Server Gemini key: Ready`.
  - Local checks (`tsc --noEmit`, `vitest run` 7/7, `vite build`, and Playwright `1440×900` laptop walkthrough) verified cleanly.
- **Still Open Before Step 1/5:**
  1. Owner to confirm **Save & Read 1 Firestore Record** succeeded on `https://nirmansathi-ai.onrender.com/`.
  2. Owner to provide `samples/plan-data.txt` (ground-truth room/door/window/setback values) and `samples/answer-key.txt` (planted mistakes) — agent must not write the answer key.
  3. Owner to test **D6** (Hindi & Bengali Live voice in AI Studio Playground) and approve running **D5** (`gemini-3.8-flash` vs `gemini-4-hydrogen` on `samples/sample-plan.pdf`) + **Step 1 (`/start-step` — Data Contract)**.
