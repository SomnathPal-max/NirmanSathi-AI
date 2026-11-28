# NirmanSathi: Requirements

Read this file first, then design.md, then tasks.md. Do not write any code until you have read all three, researched what section 11 lists, and the owner has approved your plan.

Date of facts in this file: 28 November 2026. Free plans change often. Check every limit yourself before you rely on it.

---

## 1. What we are building

NirmanSathi is a website designed for a **full-screen laptop browser**. A family in India that is about to build or buy a house uploads the builder's floor plan. The site gives them a **second opinion** in plain words: what looks wrong, why, which document says so, and what to ask the builder.

It is not an approval. It never says a plan is safe or correct. Structural safety stays with a licensed engineer and the city.

The owner can then:
- check the plot with photos and a live voice walk,
- accept fixes one by one (each fix is saved as a new version),
- see the house in 3D with a sun slider,
- record a short fly-through video of the 3D house,
- send a link to the builder or family.

The first city is **Kolkata**. The first languages are **English, Hindi and Bengali**.

---

## 2. Who uses it

- **The owner:** a family member using the website on a laptop, with little technical knowledge and no architect on call. Needs short sentences, clear buttons, full-screen layout, local language.
- **The reader of the shared link:** a builder, relative or engineer. Opens a link, reads, does not sign in.
- **You (the builder agent):** work from these files.
- **The project owner (the person giving you these files):** supplies facts you must not invent (section 5) and approves each plan before you build.

---

## 3. The golden rule: everything must be real

Every feature must work for real, from start to end, with real services. The result must be a website that strangers can use.

**Not allowed, ever:**
- hard-coded results or answers,
- fake loading bars or fake delays,
- "pretend AI" (text written by hand that looks like AI output),
- placeholder screens that look finished but do nothing,
- mock data or sample data inside the app,
- saved answers shown as if they were live.

**In simple words:** if a button says "Read my plan", a real AI model must read the real file the owner uploaded, right then. If the AI call fails, show an honest error and a retry button. Never show a made-up result to hide a failure.

**How to test without breaking this rule:** the project owner gives you a sample plan. You test by uploading it through the normal upload screen, like any owner would. It is a test file, not data inside the app.

**If a feature cannot be made real for free**, do not fake it. Leave it out and list it as "later" (section 9).

---

## 4. The free-only rule

The whole project must cost nothing. No billing account, no credit card, no paid key.

**If any step needs money, a card, a billing account or a paid key: stop and ask the project owner.** Do not add it quietly. Do not use a free trial that turns into a bill.

What the free setup uses (checked on 28 November 2026, verify again):

| Need | Free service | Limits you must design around |
| --- | --- | --- |
| Building the site | Antigravity free tier | One shared weekly quota for agent work. Run one agent at a time. |
| Hosting the site and server | Render Free Web Service (deployed from GitHub) | No credit card needed. 750 free instance hours/month. Spins down after 15 minutes idle (~1 minute cold start). Ephemeral disk (wiped on redeploy/restart). |
| Sign-in / Session | Firebase Authentication (Spark Plan — removed for now) | No card needed. Silent Anonymous Auth used for session scoping until Google Sign-In is restored later. |
| Database | Cloud Firestore (Firebase Spark Plan) | Free tier (no card): 1 GiB stored in total, 10 GiB egress per month, 20,000 writes/day, 20,000 deletes/day, 50,000 reads/day. Operations pause until midnight Pacific Time if a daily limit is reached. |
| Files (plan pages, photos) | Stored inside Firestore after shrinking | There is no file storage service on the free setup. Everything counts toward the 1 GiB. |
| Secrets (the Gemini key) | Render Environment Variables | Kept on the server only (plus public Firebase web config vars). |
| AI models | Gemini API free tier | Free models only (`gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash-lite`). Rate limits (RPM/TPM/RPD) are checked in the owner's AI Studio account (`brief/rate-limits.md`). |
| Live voice | Gemini Live model on the free tier | A cap on how many voice sessions run at once. A session with camera video lasts only about 2 minutes, audio-only about 15 minutes. The app must reconnect. |
| Air quality hint | Open-Meteo Air Quality API | No key. Non-commercial use only. A credit link to Open-Meteo is required. Ask them if use goes above 10,000 requests a day. Coarse grid (about 11 km in Europe, 45 km elsewhere). |
| Sun position | SunCalc open-source library, run in the browser | None. |

**Important privacy fact:** on the Gemini free tier, Google may use what we send (plans, photos, voice) to improve its products. The paid tier does not. So the consent notice must say this in plain words (see feature 2). This is the price of being free.

**In simple words:**
- *Quota* means a daily or monthly allowance. When it runs out, the service stops until it refills.
- *Render Free Web Service* is a no-card way to host our Node server and React app from GitHub.
- *Firestore (Spark Plan)* is Google Firebase's free no-card online database where everything the owner saves is kept.

---

## 5. What you must ask the project owner for (never invent these)

If any of these is missing, stop and ask. Say what you need and why.

1. **Kolkata's building rules as text files**, each rule with its value, unit, document name and clause number. Plus extracts from the National Building Code and Eco Niwas Samhita if the project owner wants them used.
2. **A sample plan** (PDF or photo) with some known mistakes planted in it.
3. **The hand-written plan data for the sample** (rooms, sizes, doors, windows, wall sides) and the **answer key** listing every planted mistake. The project owner or a civil engineer writes these. You must never write the answer key, because then you would be grading your own work.
4. **The wording of findings** if the project owner wants specific wording for any check.
5. **Account steps only the owner can do:** connecting GitHub to Render, creating the Firebase Spark Plan project, adding `GEMINI_API_KEY` and Firebase vars in Render's Environment panel, and opening AI Studio for API keys/rate limits. You never see or paste a key.
6. **Per-owner limits (approved by Owner):** 3 projects per owner, 6 plan pages per project, 8 site photos per project, 3 AI plan readings per day, 3 voice walks per day.

**Why this matters:** if you cannot find a rule value in the files you were given, you will be tempted to guess it. A wrong building rule is worse than no answer. Every limit, area and clause number must come from a file you were given. If it is not there, the app shows "Ask your municipality".

---

## 6. Features

Each feature says what the owner sees, then what must be true.

### Feature 1: Private projects (Sign-in removed for now)
- **Removed for now per Owner instruction** so users can open and test the website directly without a login screen.
- When sign-in is added back in a later step, each owner will sign in with a Google account and see only their own projects (tested with two real accounts).

### Feature 2: Consent and upload
- Before anything is sent, a notice appears in the owner's language. It must say: the plan and photos are sent to Google's AI to be read; Google may use them to improve its products; do not upload faces or documents with personal numbers; you can delete everything with one button.
- The owner uploads a PDF or photo of the plan (a few pages at most).
- The owner may optionally give the **location** (city/area) at upload/read time so the AI understands which area's plan it is and the rule engine can check according to that area's rules.
- The owner types or speaks builder notes, and fills in needs: plot size, city, number of floors, budget, family size.
- **Must be true:** the owner's real file is saved to their project and shown back to them after a refresh. Big files are shrunk before saving so they fit the free limits.

### Feature 3: Read the plan and confirm it
- A real Gemini model reads the uploaded drawing (along with the optional location so it understands the local area context) and returns **plan data**: rooms, sizes, doors, windows, which wall side each window is on, stairs, plot and building outline, which way north points.
- Every item has a **confidence mark** (high, medium, low).
- The owner sees the data drawn back over their own plan and can correct anything. Low-confidence items are asked about, never assumed.
- Nothing moves forward until the owner presses confirm.
- Models allowed: free ones only. Test `gemini-3.8-flash` and `gemini-4-hydrogen` on the sample plan (`gemini-2.5-pro` is deprecated), compare with the hand-written data, and use the better one. Paid-only models are not allowed.
- **Must be true:** it works on any plan the owner uploads, not only the sample. A second plan that you have never seen must be read too.
- **Must be true:** all numbers used later come from the confirmed data, never straight from the AI.

**In simple words:** *plan data* is a neat list of facts about the house (for example: "Bedroom 1, 3.0 m by 3.5 m, one window on the west wall, 1.2 m wide"). The AI turns the picture into that list. The owner checks the list. After that, ordinary programs do the maths.

### Feature 4: The six checks
Plain programs (no AI) check the confirmed data against the matching area's rule files in `knowledge/` (using the optional location provided at upload/read time, defaulting to Kolkata rules or `"Ask your municipality"` when an area's rules are not in `knowledge/`):
1. Room minimum area and width.
2. Window area against floor area, for light and air.
3. Bathroom and kitchen ventilation.
4. Stair width, riser height and tread depth.
5. Distance from the building to each plot boundary (setbacks).
6. Window direction and sun, calculated from the plot's location and the date.

- Anything about the strength of the structure is not checked. It gets the label **Ask engineer**.
- **Must be true:** the checks run on any confirmed plan data. For the sample plan they must find every planted mistake and flag nothing else.

### Feature 5: Findings in plain words
Every finding has four parts:
1. A label: **Must fix**, **Ask engineer** or **Looks fine**.
2. A plain reason.
3. The source document (name and clause).
4. A question the owner can ask the builder.

Findings are written as questions, not accusations. A short line also says what the plan does well.
- Gemini Flash may turn a check result into friendly words. It is given the numbers and the source and must not change them. If it fails, plain template wording is shown (real text built from the real result).
- **Must be true:** findings are saved and still there after refresh or on another device. Every finding has its source.

### Feature 6: Site study
The owner studies the plot, not just the drawing.
- **Photos:** each of the four sides, the road, neighbours, tall buildings nearby, trees, any water marks from the monsoon, and a compass shot.
- **Quick questions & environment details:** does water collect in the monsoon, is the road noisy, which way does the wind blow, plus an optional field for extra environment details (such as nearby factory smoke, flood drain, or market/temple noise) with a **"Must check"** toggle so marked items are guaranteed to appear in the findings.
- **Location:** from the phone's location permission, or a typed city or area. Used for the air hint and the sun path.
- **Air quality:** a real lookup from Open-Meteo for that location, shown as a regional hint, with Open-Meteo's credit link.
- **Sun path:** calculated from the location and date for any plot.
- **Live voice walk:** a real Gemini Live voice session that asks for one photo at a time, in Hindi, Bengali or English. If voice fails, the same steps work as a typed form.
- All site results are worded as **"hints from your photos and answers"**.
- **Must be true:** site results can change a review finding (for example, a bedroom whose only window faces west).

### Feature 7: Fixes and versions
- Findings turn into proposed fixes, one change per proposal, with a reason.
- The owner accepts or rejects each one.
- Each accepted fix makes a **new saved version**. No version is ever overwritten. The original plan always stays.
- After every accepted fix, **all six checks run again**, so one fix cannot silently break another.
- Anything that touches walls or structure is not proposed as a fix. It becomes "Talk to your engineer".

### Feature 8: 3D model and sun slider
- A 3D model of the house is built from the **current confirmed version**, whatever it contains.
- Walls, floors, doors and window openings are drawn from the data.
- A sun slider moves the sun through the day using the real location.
- A before-and-after switch shows the original and the fixed version.
- **Must be true:** the owner can count rooms, doors and windows in 3D and they match the data.

### Feature 9: Fly-through video
- The app moves a camera through the 3D house and records it in the owner's browser as a short video (about 15 seconds) that the owner can download.
- It is labelled **"preview walkthrough"**. It is not an AI video.
- **In simple words:** this replaces AI video, which is not free. It is real, made from the owner's own plan.

### Feature 10: Share packet
- One button makes a **link** the owner can send. The page shows findings, builder questions, the corrected plan and the 3D view, read-only.
- The reader does not sign in. The link cannot be guessed. The owner can turn it off at any time.
- **Must be true:** it works on a phone, on mobile data, for a person who has never used the app.

### Feature 11: Languages
- The whole app, the findings and the voice walk work in English, Hindi and Bengali, with a language switch on every screen.
- Wording in Hindi and Bengali for findings is reviewed by the project owner before launch.

### Feature 12: Delete my data
- One button removes the owner's files, photos, plan data, findings, versions, share links and sign-in record.
- **Must be true:** after pressing it, the data is really gone. This is tested.

### Feature 13: Limits and errors
Because everything is free, parts of the site will sometimes be full or slow.
- When an AI call is slow or fails: show a clear message and a retry button.
- When a daily limit is reached (AI or database): show a clear message that says roughly when it works again. Never a blank screen.
- Each owner has a small daily allowance for AI-heavy steps, so one person cannot use up everyone's day. The project owner sets the numbers.
- **Must be true:** these messages are tested by pushing the app past a limit.

---

## 7. Wording and safety rules (every owner-facing screen)

1. Never write the words **approved, safe, compliant, certified or accurate**. Say "second opinion".
2. Every finding has a label, a reason, a source and a builder question.
3. Show the unit (metres, square metres) every time a number appears.
4. Every AI hint is marked as a hint. The fly-through is marked "preview walkthrough".
5. Every first screen shows the consent notice and this line: "A second opinion, not an approval. Structural safety and approval stay with your licensed engineer and the city."
6. Nothing changes without the owner pressing yes.
7. The AI never decides numbers and never draws the building. The building drawing in 3D comes only from confirmed data.
8. Rule values come only from the rule files you were given.

---

## 8. Privacy and security rules

- No real family plans in tests.
- No keys in the app's code, in the browser, in logs or in these files.
- The owner's data is readable only by that owner. The shared link shows a copy that exists only while sharing is on.
- Photos are shrunk before saving. Do not store anything you do not need.

---

## 9. Not in this version (later, and why)

| Left out | Why |
| --- | --- |
| AI room render (Nano Banana) | Image models are not on the free Gemini tier. |
| AI video clip (Omni) | No free tier. The fly-through replaces it. |
| Promise that Google never uses uploads | Needs a paid key. The notice says so honestly instead. |
| Own web address | Costs money. Use the free address. |
| Blurring faces automatically | Later phase. |
| Cities other than Kolkata | Later: one rule folder per city, no new code. |

Do not build "coming soon" buttons that pretend to work. Leave these out completely.

---

## 10. How we know it is finished

All of these are true on the **live public address**, opened in a **laptop full-screen browser**:
1. A user opens the site, uploads a plan the agents have never seen (with optional location), and finishes the whole flow.
2. After refresh, the findings, versions, photos and 3D model are still there.
3. *(Account isolation test paused while sign-in is removed for now.)*
4. The sample plan: every planted mistake found, nothing wrongly flagged (checked against the project owner's answer key).
5. The voice walk works in Hindi and Bengali, and the typed form works if voice fails.
6. The share link opens for a stranger and can be turned off.
7. Delete-my-data really deletes.
8. Hitting a limit shows a clear message, not a blank screen.
9. A search of the whole project finds no hard-coded results, sample data, fake delays or banned words.
10. A short written guide lets the project owner rebuild and republish the site from nothing.

---

## 11. Research you must do before planning

Use current official documents, not memory. Write what you found, with the page names, in your plan.

1. The exact steps to move code from Antigravity to Google AI Studio (import from GitHub) and publish to Starter Tier.
2. How an imported app connects to AI Studio's Firebase sign-in and database inside Starter Tier, and how the shared database limits behave.
3. The real size limit of one Firestore document, and the best way to store shrunk images within it.
4. The free Gemini model list and the real rate limits in the owner's AI Studio account. Whether the free tier supports structured answers, image input and PDF input for the plan reader.
5. How a browser can use the Live voice model while the key stays on the server (short-lived access tokens, or the server passing audio along). Also session length rules and how to reconnect.
6. Whether the Live model speaks Hindi and Bengali well enough to use.
7. Open-Meteo's current terms, request format and credit-link rule.
8. SunCalc's current angle convention (which direction is zero, degrees or radians).
9. Which free open-source 3D library to use. Ask before adding any new library.
10. How the browser records a canvas to a video file, and on which phone browsers this works.

If a finding breaks a promise in this file, stop and tell the project owner before going on.

---

## 12. Words explained

| Word | Simple meaning |
| --- | --- |
| Plan data | A neat list of facts about the house, read from the drawing. |
| Confidence mark | How sure the AI is about one item: high, medium or low. |
| Rule engine | Ordinary program code that checks plan data against written rules. No AI inside. |
| Knowledge folder | The text files with Kolkata's rules. The only place rule values may come from. |
| Finding | One result of a check, with label, reason, source and a question. |
| Version | A saved copy of the plan at one moment. Fixes add new versions; old ones stay. |
| Setback | The gap between the building and the plot boundary. |
| Quota | An allowance that runs out and refills later. |
| Real | Works with live services and real files, start to end. Not pretend. |
| Hint | Advice drawn from photos and answers, not a measured fact. |
