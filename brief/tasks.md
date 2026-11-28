# NirmanSathi: Tasks

This file tells you what to do, in what order, and how to prove each step is done. Read requirements.md and design.md first. No code is written here; you write it.

**Who does what.** Each task says **Agent** (Antigravity) or **Owner** (the project owner). Some steps happen in Google AI Studio, which only the Owner can sign in to. When a step is the Owner's, write the steps in plain words, numbered, so it takes minutes.

---

## Part A. How to work (applies to every step)

1. **Read, think, research, then plan, then build.** For each step, run `/start-step` first. It makes you: re-read the files, say the step in your own words, list anything unclear, research what the step needs, and write an implementation plan. You build only after the Owner approves the plan.
2. **One agent at a time.** The free Antigravity plan has a small weekly quota for agent work. Do one step, finish it, then start the next. Do not run several agents in parallel. Small helper tasks (running tests, scanning files) are fine.
3. **Ask, never invent.** If a rule value, key, account, setting or file is missing, stop and ask. Say what you need and why. Never use a placeholder to carry on.
4. **Free only.** If a step needs a card, a billing account or a paid key, stop and ask.
5. **Real only.** No hard-coded results, sample data inside the app, fake delays, pretend AI or placeholder screens. Test with the sample plan by uploading it through the real upload screen.
6. **Proof before "done".** Run the tests for what you changed. Show a walkthrough with screenshots, taken in a real browser at laptop full-screen width. Say honestly what does not work yet.
7. **Do not edit the Owner's folders.** knowledge and samples belong to the Owner.
8. **Ask before adding a new library.**
9. **Keep notes.** After each step, write 5 to 10 plain lines in the brief folder: what was built, what was verified, what is still open.

---

## Part B. Setting up Antigravity (Step S, done once)

**Owner does:**
1. Install Antigravity and sign in with a personal Google account.
2. Set the review policy to **Review-driven**, so the agent asks before risky steps.
3. Set terminal permissions: allow the version-control tool, the package manager and the test runner. Deny commands that delete files and anything that touches billing or cloud settings.
4. Set the browser script policy to **Request review**, then install the Chrome extension the browser agent uses.
5. Start a version-control repository on GitHub (private). This is also how code moves to AI Studio later.
6. Optionally connect one documentation helper so agents can read current Google, Firebase and Gemini docs. Add nothing else.
7. Create the folders listed in design.md section 3 and put requirements.md, design.md and tasks.md in the brief folder. Fill the knowledge and samples folders (requirements section 5).

**Agent does:** create the rules, skills and workflows below from these files. Check the Rules and Skills panels for the folder name (`.agents/` or `.agent/`).

### Rules (always on, kept short)
1. Read the brief, requirements, design and tasks first.
2. AI never decides numbers. Every count and measurement comes from owner-confirmed plan data.
3. Rule values come only from the knowledge folder. If missing, show "Ask your municipality".
4. AI never draws the building. The 3D model comes only from confirmed data.
5. Never write approved, safe, compliant, certified or accurate in owner-facing text. Say "second opinion". Structural questions get **Ask engineer**.
6. Every finding has a label, a reason, a source and a builder question.
7. Nothing changes without the owner's yes. Every accepted fix makes a new saved version.
8. Metres and square metres, with the unit shown.
9. Laptop full-screen. English, Hindi and Bengali.
10. Privacy: no real plans in tests, no keys in code or logs, consent notice before upload.
11. Real, not simulated: nothing hard-coded, no fake delays, no sample data left in the app.
12. Free only. Stop and ask if anything needs money.
13. Ask for every key and setting. Never invent, hard-code or placeholder a credential.
14. Done means proven: tests run and walkthrough shown.

### Skills (short instruction notes loaded when needed)
Write each as a description of the exact situation it covers, so Antigravity loads it at the right time.

| Skill | Load when | What it holds |
| --- | --- | --- |
| plan-reading | A drawing must become plan data | The plan data fields, the chosen free model, the "say unknown" rule, confidence marks, what the confirm screen shows |
| rule-checks | A check is written or changed | The six checks, their inputs, sources and labels |
| finding-writer | A check result becomes owner text | The four-part finding, plain words, template wording, the checks on AI wording |
| site-study | Site questions and photos are built | The photo list, three questions, Open-Meteo use and credit link, "hints" wording |
| voice-guide | The voice walk is built | One request at a time, retakes, languages, reconnect after about 2 minutes, typed fallback |
| fix-proposer | Fixes are proposed | One change per proposal, new version per acceptance, re-run all checks, no structural fixes |
| 3d-builder | The 3D model or fly-through is built | Slabs, wall boxes, openings, sun slider, before and after, recording |

### Workflows (saved slash commands)
| Command | What it does |
| --- | --- |
| `/start-step` | Re-reads the three files, restates the step, researches, writes an implementation plan, waits for approval |
| `/check-sample` | Runs the whole review on the sample plan and compares with the answer key: matches, misses, false alarms |
| `/safety-audit` | Scans every owner-facing screen and text for banned words, missing labels, missing sources, hard-coded results, sample data left behind, fake delays |
| `/demo-run` | Walks the full owner journey in the browser at laptop full-screen width with a recording and screenshots |
| `/prepare-publish` | Gets the repository ready for AI Studio and writes the Owner's publish steps in plain words |

**Proof for Step S:** the Owner can see the three files, the rules, the skills and the workflows in Antigravity, and `/start-step` runs.

---

## Part C. Day 0: prove the free route (before any feature)

These checks decide whether the plan works. Do them first.

| # | Who | Task | Done when |
| --- | --- | --- | --- |
| D1 | Owner | In AI Studio, signed in with a personal Gmail that never had billing, open Build mode, make a tiny app and press Publish. | Starter Tier is offered and the app opens at a public address. If not offered, stop. Tell the Agent. The Agent then reports the options in requirements section 4 and the fallback in the earlier free-plan document. |
| D2 | Agent + Owner | The Agent builds a tiny app (a page, a small server, one database save and read; sign-in removed for now). The Owner pushes it to GitHub, imports it into AI Studio, turns on Firebase there, and publishes. | The tiny app saves and reads one record and runs at the public address. This proves the handover. |
| D3 | Agent | Research items 1 to 10 in requirements section 11. Write what you found, with page names. | A short research note in the brief folder. Anything that breaks a promise is flagged to the Owner. |
| D4 | Owner | Open the rate limits page in AI Studio and copy the free-tier numbers for the models you will use. | Real numbers written in the brief. |
| D5 | Agent + Owner | Run the sample plan through Gemini 3.8 Flash and Gemini 2.5 Pro in the playground. Compare with the hand-written data. Run each three times. | One model chosen. The result is written as real numbers (what was read right, wrong or missed). |
| D6 | Owner | Try the Live voice model in the playground in Hindi and Bengali with the camera. | A note on how well each language works. Languages that fail get the typed form only. |
| D7 | Agent | Test in a real browser: shrink an image, save it in the database, read it back; record a 3D canvas to a video. Note which phone browsers can record. | Both work, or the limit is written down. |

If D1 or D2 fails, nothing else starts.

---

## Part D. Build steps

Order matters. Each step starts with `/start-step`.

### Step 1. The contract
- **Goal:** one agreed description of the data, so every later step fits.
- **Owner provides:** the brief and the knowledge folder's layout.
- **Do:** write a one-page contract in plain words covering: plan data (plot, building outline, rooms, sizes, doors, windows, wall sides, stairs, north direction, confidence marks), a finding, a version, a site study, a fix proposal, a share, daily counters. Also the layout of one rule entry in the knowledge folder.
- **Proof:** the Owner can read it and agrees every field is named and explained.

### Step 2. App shell and limits base (sign-in removed for now)
- **Goal:** a real website with projects, the three languages and honest errors (without sign-in wall for now).
- **Do:** create, list and open projects; language switch; the consent notice and the safety line on the first screen; the shared error messages for slow calls and for full limits; daily allowance counting; deny-by-default database rules.
- **Proof:** projects persist across refresh. The consent notice appears before anything else. A forced limit shows the clear message.

### Step 3. Upload and file storage
- **Goal:** the owner's real file is saved and shown back.
- **Do:** upload for a PDF or photo; optional location (city/area) input at upload/read time; shrink in the browser; split a PDF into pages; save inside the database following design section 5; builder notes typed or spoken; the needs form; show the saved pages after refresh.
- **Owner provides:** the sample plan.
- **Proof:** the sample plan uploads, survives a refresh, and appears on a second device. Storage used is measured and reported against the free limit.

### Step 4. Read the plan and confirm
- **Goal:** a real AI reading, checked by the owner.
- **Do:** server call to the chosen free model following design section 6; the answer check; the confirm screen that draws data over the plan; edit any item; low-confidence items asked first; save a confirmed version.
- **Proof:** extracted data shown beside the hand-written data for the sample; low-confidence items flagged; nothing moves on until confirm; a second plan the agents have never seen also reads and confirms.

### Step 5. Rule engine and the six checks
- **Goal:** plain code that checks any confirmed plan.
- **Owner provides:** the knowledge files and the answer key.
- **Do:** read the knowledge folder; build the six checks in design section 7; build tests from the answer key.
- **Proof:** `/check-sample` shows every planted mistake found, no missed ones, no false alarms. A missing rule value shows "Ask your municipality".

### Step 6. Findings
- **Goal:** four-part findings in the owner's language.
- **Do:** friendly wording by a free Gemini Flash model with the checks and template fallback in design section 8; show findings sorted by label with the source on each; save them; builder questions list.
- **Proof:** findings for every planted mistake, each with its source. Findings survive refresh. A forced AI failure shows the template wording, not an error page.

### Step 7. Site study (photos, questions, air, sun)
- **Goal:** real site hints.
- **Do:** photo list and shrinking; the three questions; location; Open-Meteo air hint with the credit link; sun path; save the study; let hints change findings.
- **Proof:** the site study changes at least one finding (for example, a west-facing window) and says "from your photos and answers". The air hint matches a direct look at Open-Meteo for the same place.

### Step 8. Live voice walk
- **Goal:** a real spoken site walk.
- **Do:** follow design section 9: key stays on the server; one request at a time; Hindi, Bengali, English; retake requests; reconnect after about 2 minutes and carry on; save notes; instant switch to the typed form when voice fails.
- **Proof:** a spoken walk in Hindi and in Bengali on a real phone that asks for each side of the plot; a forced voice failure opens the typed form at the same step.

### Step 9. Fixes and versions
- **Goal:** owner-approved changes saved as versions.
- **Do:** follow design section 10: proposals, accept or reject, new version, re-run all checks, compare versions, undo.
- **Proof:** two or three accepted fixes; a version list; the original is still there; all checks re-ran after each fix.

### Step 10. 3D model, sun slider, fly-through
- **Goal:** the house in 3D, from real data.
- **Do:** follow design section 11: build from the latest confirmed version, sun slider, before and after, fly-through recording.
- **Proof:** the Owner counts rooms, doors and windows in 3D and they match the data. The fly-through video downloads and plays on a phone. The button is hidden with a clear note on browsers that cannot record.

### Step 11. Share packet and delete-my-data
- **Goal:** a link to send, and a real delete.
- **Do:** make the share copy and token; the read-only page with findings, builder questions, corrected plan and 3D view; turn off sharing; the delete-my-data button in small safe batches.
- **Proof:** a stranger opens the link on a phone without signing in; it stops working when turned off; after delete, the records, pictures and link are gone.

### Step 12. Limits, audit and publish
- **Goal:** the live public site.
- **Do:**
  1. Test every limit message by pushing past each limit.
  2. Run `/safety-audit` and fix everything it finds.
  3. Ask a helper agent to search the whole project for hard-coded results, sample data and fake delays, and remove what it finds.
  4. Run `/prepare-publish`: clean repository, Owner's steps in plain words.
  5. **Owner** imports from GitHub into AI Studio, checks the Firebase connection and Secrets panel, and presses Publish. Use a your-app-name.ai.studio address.
  6. Run `/demo-run` against the live address in a full-screen laptop browser.
  7. The Agent writes the **rebuild guide**: how to recreate everything from nothing, in plain words.
- **Proof:** the ten statements in requirements section 10 are true on the live address.

---

## Part E. Order, time and what to drop

**Order:** S, then Day 0, then Steps 1 to 12 one after another. Steps 5 and 6 depend on Step 4 and Step 1. Step 7 and Step 8 need Step 3. Step 10 needs Step 9.

**Time:** the weekly agent quota may not cover everything in a short window. After each step, tell the Owner how much of the quota seems used. If it will run out, the Owner may continue in AI Studio's Build mode, which uses the same kind of agent; its limits were not checked. Do not rush by skipping proof.

**If time or quota runs short, drop in this order:**
1. The fly-through recording.
2. The Live voice walk (keep the typed form).
3. The before-and-after toggle.

**Never drop:** the confirm step, the sources on findings, the consent notice, the database rules, the limit messages, delete-my-data.

A dropped feature is removed from the screens completely. Do not leave a button that pretends.

---

## Part F. Final checklist (the Owner ticks each)

- [ ] Live public address works in a full-screen laptop browser.
- [ ] New plan, whole flow finished.
- [ ] Refresh does not lose findings, versions, photos or the 3D model.
- [ ] *(Account isolation check paused while sign-in is removed for now.)*
- [ ] Sample plan: all planted mistakes found, no false alarms.
- [ ] Voice walk works in Hindi and Bengali; typed form works when voice fails.
- [ ] Share link works for a stranger and can be turned off.
- [ ] Delete-my-data removes everything.
- [ ] Hitting a limit shows a clear message and a retry time.
- [ ] Safety audit clean: no banned words, every finding has a source, no hard-coded results, no leftover sample data.
- [ ] Consent notice and the "second opinion" line on the first screen, with the Google-use sentence.
- [ ] Rebuild guide tested by following it.
- [ ] Nothing in the project needed a card or billing account.

---

## Words explained

| Word | Simple meaning |
| --- | --- |
| Agent | One Antigravity helper working on one task. |
| Implementation plan | The agent's written plan, shown before it builds, so you can fix it early. |
| Walkthrough | The agent's report after building, with screenshots and a recording. |
| Rule (Antigravity) | An instruction the agent always follows. |
| Skill | A note the agent loads only when the task matches. |
| Workflow | A saved prompt started by typing a slash. |
| Publish (AI Studio) | The button that puts the site on a public address. Only the Owner can press it. |
| Import from GitHub | How the code gets from Antigravity's work into AI Studio. |
