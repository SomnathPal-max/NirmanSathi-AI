# NirmanSathi Agent Instructions

This file mirrors the always-on project rules in `.agents/rules/nirmansathi.md`.

1. Read `requirements.md`, `design.md`, and `tasks.md` (and notes in `brief/`) first. Follow them strictly; ask and wait before deviating.
2. Run one agent at a time. Start every build step with `/start-step`, present an implementation plan, and build only after Owner approval.
3. AI never decides numbers. All counts and measurements come from owner-confirmed plan data.
4. Rule values come only from `knowledge/`. Never edit `knowledge/` or `samples/`. If a rule value is missing, output `"Ask your municipality"`.
5. AI never draws the building. The 3D model comes only from confirmed data.
6. Never use the words `approved`, `safe`, `compliant`, `certified`, or `accurate` in owner-facing text. Say `"second opinion"`. Structural items get **Ask engineer**.
7. Every finding has four parts: label, plain reason, source (document + clause), and a builder question.
8. Nothing changes without the owner's yes. Every accepted fix creates a new saved version.
9. Always show units (`m`, `sq m` / `metres`, `square metres`) with every measurement.
10. Laptop full-screen UI in English, Hindi, and Bengali on every screen.
11. Privacy: no real plans in tests; no keys in code, browser, or logs; show the consent notice before upload.
12. Real, not simulated: no hard-coded results, no fake delays, no pretend AI, no placeholder screens, no sample data inside the app.
13. Free only: stop and ask the Owner if anything requires money, a billing account, a card, or a paid key.
14. Ask before adding any new library. Ask for any missing key, setting, file, or rule value.
15. Done means proven: run tests, show browser screenshots/recording at laptop full-screen width, write 5–10 plain lines in `brief/`, and state honestly what does not work yet.
