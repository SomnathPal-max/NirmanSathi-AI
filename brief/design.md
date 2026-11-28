# NirmanSathi: Design

This file explains how to build what requirements.md asks for. It gives ideas and rules, not code. Where a choice is left to you, say which option you chose and why in your plan.

Read requirements.md first. Words like "plan data", "quota" and "Starter Tier" are explained there.

---

## 1. The big picture

Five parts talk to each other:

1. **The app in the browser.** The screens the owner sees. Runs full-screen on a laptop browser.
2. **One small server.** Holds the secret Gemini key, calls Gemini, calls Open-Meteo, checks who is signed in, and enforces daily limits. The browser never sees the key.
3. **The rule engine.** Plain code that checks confirmed plan data. It can run in the server and also in the browser, so the owner sees results quickly. It must give the same answer in both places.
4. **The database (Firestore) and sign-in (Firebase Authentication).** Keep everything the owner saves.
5. **Outside services.** Gemini (reading, words, voice) and Open-Meteo (air quality hint).

The sun path and the 3D view are drawn in the browser.

**In simple words:** the browser is the shop front, the server is the back office with the keys, the database is the filing cabinet, and Gemini is a clever helper the back office phones when needed.

The path of one owner's job:

upload plan → AI reads it → owner confirms → rule engine checks → findings → site study → fixes (new versions) → 3D and fly-through → share link.

---

## 2. Where it runs and how it gets there

- The site is **hosted free on Render** (Node Web Service, no credit card) connected to **Firebase Spark Plan** (Firestore + Anonymous Auth, no credit card).
- Antigravity writes and tests the code and pushes to **GitHub**. Render deploys directly from the `main` branch.
- **Only the owner can do the Render, Firebase Console, and AI Studio key steps** (creating the Firebase project, adding Environment Variables in Render, reading AI Studio rate limits). Antigravity prepares everything cleanly so those steps take minutes.
- Build the app as a React/Vite frontend served by one lightweight Express/Node server (`server/index.ts`, built via `npm install --include=dev && npm run build`, started via `npm start`).
- The server's disk is wiped on redeploy or spin-down. **Nothing important is ever saved on the server's disk.** Everything lives in Firestore.
- Only one copy of the free server runs (and spins down after 15 min idle with ~1 min wake-up). So the server must stay light: no heavy work, no long jobs that block others.
- No separate paid file storage or paid background workers exist on the free setup. Design without them.

---

## 3. Folders and who works in them

Give each agent its own folder so two agents never edit the same files.

| Folder | Holds | Works in it |
| --- | --- | --- |
| brief | One page in plain words: the flow, the safety rules, the scope | The project owner |
| contract | The agreed shape of plan data, a finding, a version, a share | Contract step, then read-only |
| app | The full-screen laptop website screens | App work |
| server | The server and everything it calls | Server work |
| rule-engine | The checks and their tests | Rule work |
| viewer-3d | 3D scene, sun slider, fly-through | 3D work |
| knowledge | Kolkata rule files as text, supplied by the project owner | Project owner only |
| samples | Sample plan, hand-written data, answer key | Project owner only |
| agent-config | Rules, skills, workflows for Antigravity | Project owner and setup step |

The agent-config folder is called `.agents/` in newer Antigravity guides and `.agent/` in older ones. Open the Rules and Skills panels in your version and use the name it shows.

---

## 4. What is stored (in plain words)

Everything is saved in the database, in these groups. Names are ideas; you choose the final names in the contract step.

**Owner record**
- who they are (from sign-in), chosen language, consent given and when, daily use counters.

**Project** (many per owner, limited by the project owner's number)
- title, city, the owner's needs (plot size, floors, budget, family size), builder notes, created time, which version is current.

**Plan files** (many per project)
- page number, shrunk image, original type, size, time.

**Plan version** (many per project, never edited after saving)
- version number, who or what made it (AI reading, owner correction, accepted fix), full plan data with confidence marks, a short reason, link to the version it came from.

**Findings** (belong to one version)
- label, check name, plain reason, source document and clause, builder question, the numbers used, the language.

**Site study** (one per project)
- photos (shrunk), the three answers, location, air hint (value, time, source), sun path summary, voice walk notes, and the hints produced.

**Fix proposals** (belong to a version)
- the one change, the reason, state: proposed, accepted or rejected.

**Share** (zero or one active per project)
- a long random token, a snapshot copy of what the reader sees, on or off, created time.

**Daily use counters**
- one small record per owner per day for the AI-heavy steps.

**Rules for storing:**
- A version is never changed after it is saved. A fix makes a new version that points to the old one.
- The share holds a **copy**, so a stranger never needs permission to read the owner's real project.
- Keep the records small. Firebase Spark Plan free limits are 1 GiB total and 20,000 writes/day.

---

## 5. Keeping files inside the free database

There is no file storage service, so images live inside the database.

- **Shrink in the browser before sending.** Plan pages: long side about 2,000 pixels, saved as compressed pictures. Photos: long side about 1,024 pixels. A PDF is turned into one picture per page in the browser.
- **Each stored piece must fit one database record.** One record can hold only about 1 MiB (verify this). If a page is larger after shrinking, shrink more or split it into pieces stored in separate records and joined when shown.
- **Budget (approved by Owner):** a project with 3 plan pages and 8 photos is about 3 MB. Per-owner caps are set to **3 projects**, **6 plan pages per project**, and **8 site photos per project**.
- **Save reads too.** There are only 50,000 reads a day. Do not re-read pictures every time a screen opens. Keep pictures in the browser's memory while the owner is in a project. Load the list of findings once. Avoid live-updating views of large data.
- **Writes:** save in batches. Do not save on every keystroke.
- Tell the owner honestly when they hit a limit (section 12).

---

## 6. Reading the plan

1. The browser sends the shrunk page pictures, optional location (so AI knows the area context), and the owner's needs to the server.
2. The server checks the owner's daily allowance, then asks a free Gemini model to read the pictures.
3. The model must answer in a fixed shape (the plan data shape from the contract). Use the model's "structured answer" feature so the reply is always in that shape. Verify that the free tier supports it.
4. Every item carries a confidence mark. The model is told to say "unknown" instead of guessing, and to list what it could not read.
5. The server checks the reply: required fields present, sizes are believable numbers, units are metres, no room with zero size. A reply that fails the check is not shown as a result. The owner gets "We could not read this page clearly" and a retry button.
6. The browser draws the plan data over the owner's own picture: room names, sizes, window and door marks. The owner taps any item to fix it. Low-confidence items are highlighted and asked about first.
7. The owner presses confirm. Only then is a **version** saved, marked "confirmed by owner". All later work uses that version.

**Choosing the model:** on day 0 test the free models (`gemini-3.8-flash` and `gemini-4-hydrogen`) on the sample plan (`gemini-2.5-pro` is deprecated). Compare with the hand-written data, room by room, door by door and window by window. Run it three times to see if answers stay steady. Pick the better one. Write the result as a real number the project owner can say aloud, such as "found 4 of 5 doors on the first read".

**Compass:** the plan data needs which way north points. If the drawing shows a north arrow, read it. If not, ask the owner, and offer the phone's compass.

**Never:** use numbers from the AI that the owner has not confirmed. Never fill a missing size with a guess.

---

## 7. The rule engine

**What it is:** ordinary code that takes confirmed plan data plus the knowledge folder and returns results. No AI inside. Same input always gives the same output.

**The knowledge folder.** Each rule is one entry with: an area/city scope, a name, the value, the unit, the document name, the clause number, and the room or situation it applies to. The engine selects rules matching the provided location (or default Kolkata) and reads values only from here. If a needed value is missing, the result is "Ask your municipality", never a guessed number. The project owner adds new rules by adding entries, not by changing code.

**The six checks, as ideas:**

1. **Room size.** For each room type, compare area and the shorter side with the minimum in the rules. Result lists the room, the actual value, the minimum, the source.
2. **Light and air.** Add up window areas in each habitable room. Compare with floor area as a share, using the rule's share. Count only windows that open to the outside or an open shaft.
3. **Bathroom and kitchen ventilation.** Each needs an opening to outside air or a shaft of at least the rule's size. A bathroom with neither is flagged.
4. **Stairs.** Compare width, riser (step height) and tread (step depth) with the rules. If there is no staircase in a multi-floor plan, ask the owner.
5. **Setbacks.** From the plot outline, the building outline and the plot sides, work out the gap on each side. Compare with the front, side and rear gaps in the rules for that plot size and building height.
6. **Window direction and sun.** From the plot's location and the date, work out where the sun is through the day (with the SunCalc library). For each window, use the wall side and north direction to see when direct sun hits. Flag hints such as a bedroom whose only window faces west. These are hints, not measured facts. Sun hints are never "Must fix" unless a written rule says so.

**Labels:**
- **Must fix:** a written rule is clearly broken by confirmed numbers.
- **Ask engineer:** anything about structure, or where data is missing or doubtful.
- **Looks fine:** the check passed.

**Quality rules:**
- Each check has its own tests, written from the project owner's answer key.
- A passed check still appears as "Looks fine" with its source, so the owner sees what was checked.
- Any check that cannot run (missing data) says so and says why.

---

## 8. Writing the findings

The rule engine gives a result: label, numbers, source, rule. Turning it into friendly words is the only job the AI has here.

- Ask a free Gemini Flash model to write a short plain reason and a polite question for the builder, in the owner's language.
- Give it the exact numbers and source. Tell it it must not change them or add new facts.
- **Check the reply with plain code:** the numbers and the source name must appear unchanged; none of the banned words (approved, safe, compliant, certified, accurate) may appear; the label must be unchanged. If a check fails or the call fails, use the **template wording** instead: fixed sentence patterns filled with the real numbers. The template is real text built from the real result, not pretend.
- Add one short line about what the plan does well.
- Findings are questions, not blame.

---

## 9. Site study

**Photo list:** four sides of the plot, the road, neighbours, tall buildings, trees, water marks from the monsoon, a compass shot. Shrink each photo in the browser.

**Quick questions & environment notes:** monsoon water, road noise, wind direction, plus an optional extra environment notes field with a **"Must check"** toggle—any item marked **"Must check"** is guaranteed to appear as a site-hint finding (with `"from your photos and answers"` wording).

**Location:** use the phone's location permission, or a typed area name turned into coordinates by Open-Meteo's place lookup. Show the owner the place found and let them correct it.

**Air quality hint:** the server asks Open-Meteo for the location and shows the result as "regional hint, not a reading at your plot". Always show the Open-Meteo credit link. Keep one lookup per project per day to stay far below the 10,000 a day line. Remember: this service is for non-commercial use.

**Sun path:** calculated in the browser from location and date. Confirm which direction angle zero means in the library version you install.

**Voice walk (Gemini Live):**
- The server holds the key, so the browser cannot connect with it. Pick one of two ways after reading the current docs: (a) the server hands the browser a short-lived access token for one session, or (b) the server passes audio both ways. Prefer (a) if the free tier allows it.
- One request at a time, short sentences. It asks for the north side, then east, and so on, then the road, neighbours, trees, water marks, compass.
- It asks for a retake if a photo is dark or blurry.
- The camera sends about one picture a second.
- Sessions with video end after about 2 minutes. The app must save progress, reconnect, and carry on from the same step without asking again.
- Works in Hindi, Bengali and English. If a language does not work well in your tests, say so and keep the typed form for it.
- **If voice fails for any reason**, the app switches to the typed form at the same step, with the same questions. This is a real working form, not a fake.
- Voice results are saved as notes in the site study.

**Hints:** the site study produces hints worded as "from your photos and answers". They may add to or change a finding (for example, adding a note to the west-window finding). The photo-based hints come from a free Gemini model looking at the photos; they are never shown as measurements.

---

## 10. Fixes and versions

- Each proposal is one change with a reason, for example "make the bedroom window 0.4 m wider to reach the light rule". The change is a number or a window in the plan data, worked out from the rule, not guessed by the AI.
- The AI may help phrase the reason, using the same checks as findings.
- Wall moves and structural changes are not proposed. The card says "Talk to your engineer".
- When the owner accepts: save a new version (pointing to the old one), run all six checks again, show what changed, and show the new findings.
- If an accepted fix causes a new problem, show it straight away and offer to undo (which simply goes back to the earlier version).
- Rejecting a proposal saves nothing except that it was rejected.
- The owner can open any older version and compare it with the current one.

---

## 11. 3D model, sun slider and fly-through

**3D scene** built only from a confirmed version:
- floors as flat slabs,
- walls as boxes along the room edges,
- doors and windows as openings cut into walls,
- each room labelled in the owner's language,
- a simple sky and ground.

If the plan data has no height, use the standard floor height stated in `knowledge/kolkata/kmc-building-rules-2009.md` (`2.90 m` per KMC Rule 106). Never invent an ungrounded constant.

**Sun slider:** moves the light and the shadows through the day for the chosen date and the plot's real location. Shows the time.

**Before and after:** switch between the first confirmed version and the current one.

**Fly-through:**
- The camera follows a path that goes through the main rooms in order, about 15 seconds.
- The browser records what the 3D view shows and offers a video file to download.
- Not stored in the database (too big for the free limits). The owner can make it again at any time.
- Label: "preview walkthrough". It is not an AI video.
- Check which phone browsers can record. If one cannot, hide the button there and say why in plain words.

**Library choice:** use a free open-source 3D library. Ask before adding any new library.

---

## 12. Limits, errors and protecting the free allowance

**What can run out and what the owner sees:**

| What runs out | What happens | What the owner sees |
| --- | --- | --- |
| Gemini rate limit | Call refused for a short time | "The AI helper is busy. Try again in about N minutes." plus a retry button |
| Gemini daily allowance | Calls refused until refill | Message with a rough time it works again |
| Database daily limit | Whole database pauses until about midnight Pacific (about 12:30 to 1:30 pm India time) | "Today's free limit is used up. It works again around X." Read-only pages that are already loaded keep showing |
| Owner's own daily allowance | The server refuses that step for that owner | "You have used today's limit for this step." |
| Voice session limit | Live connection refused | The typed form opens at once |
| Open-Meteo unavailable | Lookup fails | "Air hint unavailable right now." The rest of the study continues |
| Server restarted | In-progress call lost | The owner sees an error and retries; saved data is untouched |

**Per-owner allowance (approved by Owner):** count only the expensive steps (plan reading, finding words, voice start). Store the count in one small daily record per owner: **3 plan readings/day** and **3 voice walks/day** (with `gemini-3.5-flash-lite` at 15 RPM for finding wording).

**Honest about it:** Google says free limits are not guaranteed. The site can be full on a busy day. This is a known cost of being free. The messages must be clear, never a blank page.

---

## 13. Security

- Sign-in is removed for now per Owner instruction (to be restored in a later phase).
- **Database rules:** deny-by-default rules (`firestore.rules`) protect collections; when sign-in is re-enabled, rules enforce strict per-user `request.auth.uid` isolation tested with two real accounts. A reader of a share link can read only that share's copy.
- The server checks the request and daily allowance on every call that uses the AI or writes data.
- No key in the browser, in saved files or in logs. Secrets live in Render's Environment Variables panel.
- Share tokens are long and random and can be switched off.
- Photos and plans are never shown in logs.
- The delete-my-data step removes the owner's records, pictures, shares and sign-in record, in a set order, and reports success only after checking they are gone. It must work in small batches so it stays inside the daily write limit; if it cannot finish today, it says so and continues tomorrow.

---

## 14. Languages

- All screen text lives in one place per language: English, Hindi, Bengali.
- The AI is told which language to answer in for finding words and the voice walk.
- Rule names and source titles stay in their original language and are shown beside the translation.
- The language choice is remembered for the owner.
- The project owner reviews Hindi and Bengali finding wording before launch.

---

## 15. How we test

1. **Rule engine against the answer key.** Every planted mistake found. Nothing wrongly flagged.
2. **Plan reading against hand-written data.** Room by room, door by door, window by window. Run three times. Also run one plan the agents have never seen.
3. **Wording.** A safety audit finds no banned word, no finding without a source, no screen without the right note.
4. **Flow in a real browser at laptop full-screen width.** A browser agent walks the whole owner journey and records it.
5. **Privacy & sharing.** A share link works without signing in and stops working when turned off. (Two-account isolation test resumes when sign-in is re-enabled.)
6. **Limits.** Push the app past a limit and check the message, the retry and the recovery.
7. **No pretend code.** An agent searches the whole project for hard-coded results, sample data, fake delays and unused placeholders, and the project owner reads the report.
8. **Delete.** Press delete-my-data, then check the database and the share link.

The project owner writes the answer key. The agent that writes the code must not write it.

---

## 16. Things this design deliberately leaves out

- AI-made pictures and videos (not free).
- A separate file storage service, secret vault or background jobs (not available on the free setup).
- Login by email or phone (not needed; keeps it simple and free).
- Any screen that only pretends.
