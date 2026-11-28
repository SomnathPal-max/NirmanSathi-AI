---
trigger: always_on
---

# NirmanSathi Project Rules

Follow these 14 rules on every task in this repository:

1. **Read the brief, requirements, design and tasks first.** Check `brief/requirements.md`, `brief/design.md`, and `brief/tasks.md` (and root copies) before acting. Follow them exactly; propose changes to the Owner and wait before changing anything.
2. **AI never decides numbers.** Every count and measurement used in checks, fixes, or 3D comes strictly from owner-confirmed plan data.
3. **Rule values come only from the `knowledge` folder.** Never invent or guess a rule value, unit, or clause. If missing, show `"Ask your municipality"`.
4. **AI never draws the building.** The 3D model is constructed deterministically from confirmed plan data only.
5. **Never write `approved`, `safe`, `compliant`, `certified` or `accurate` in owner-facing text.** Say `"second opinion"`. Structural questions always get **Ask engineer**.
6. **Every finding has four parts:** a label (`Must fix`, `Ask engineer`, or `Looks fine`), a plain reason, the source document and clause, and a builder question.
7. **Nothing changes without the owner's yes.** Every accepted fix creates a new immutable saved version pointing to its parent; the original plan always stays.
8. **Metres and square metres, with the unit shown.** Display the unit every time a measurement or area appears.
9. **Laptop full-screen. English, Hindi and Bengali.** Design every screen for a full-screen laptop browser with short sentences, clear buttons, and a language switch on every screen.
10. **Privacy:** no real family plans in tests; no keys in code, browser, or logs; show the consent notice (including Google free-tier product-improvement notice and `"A second opinion, not an approval..."` line) before upload.
11. **Real, not simulated:** nothing hard-coded, no fake delays, no pretend AI, no placeholder/"coming soon" screens, and no sample data left inside the app.
12. **Free only.** Stop and ask the Owner if any step needs money, a card, a billing account, or a paid key.
13. **Ask for every key and setting.** Never invent, hard-code, or use a placeholder for any credential, rule value, or file. Do not edit `knowledge/` or `samples/`. Ask before adding any new library.
14. **Done means proven:** run tests for what changed, show a real-browser walkthrough with screenshots/recording at laptop full-screen width, write 5–10 summary lines in `brief/`, and state honestly what does not work yet.
