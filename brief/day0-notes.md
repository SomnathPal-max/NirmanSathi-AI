# Day 0 Notes — Laptop Full-Screen Update & Verification

- **Built:** Updated specs (`requirements.md`, `design.md`, `tasks.md` + `brief/` copies), rules (`.agents/rules/nirmansathi.md`, `AGENTS.md`), skills (`demo-run`, `plan-reading`, `site-study`), and Day 0 app (`app/styles.css`, `app/App.tsx`, `app/i18n.ts`, `app/lib/firebase.ts`) for a **full-screen laptop layout**, **sign-in removed for now** (using silent Firebase anonymous session when Firebase is enabled), and **optional location at upload/read time** in the specs.
- **Verified:** `tsc --noEmit` passed; `vitest run` passed **7/7 tests** in `tests/day0.test.ts`; `vite build` succeeded in 5.97s (`dist/` updated). Live local server verified on `http://localhost:3000` (HTTP 200 on `/`, working `/api/health`).
- **Not verified / Open:**
  1. Automated browser screenshots/recording at laptop full-screen remain blocked until `chrome_devtools` MCP tools (`navigate_page`, `take_screenshot`, `upload_file`, etc.) are enabled or `playwright` is approved.
  2. Site Study **"Must check"** option confirmed (Option 1): owner can type extra environment notes and toggle **"Must check"** so marked items always appear in findings.
  3. Owner Day 0 steps (`brief/day0-owner-steps.md`: D1 Starter Tier, D2 GitHub → AI Studio → Firebase → Publish, D4 rate limits, D5 sample plan + `knowledge/` rules, D6 Hindi/Bengali Live voice) await Owner execution.
