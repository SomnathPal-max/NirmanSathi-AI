---
name: start-step
description: >-
  Run at the start of every NirmanSathi build step (/start-step). Re-reads
  requirements.md, design.md, and tasks.md, restates the step, surfaces
  unclear/missing items, researches needed docs, writes an implementation plan,
  and waits for Owner approval before editing code.
---

# /start-step — NirmanSathi Step Kickoff

Follow these steps strictly in order before writing any code for a build step:

1. **Re-read the specs:** Read `requirements.md`, `design.md`, and `tasks.md` (plus recent notes in `brief/` and `contract/` if present).
2. **Restate the step in plain words:** State what the current step from `tasks.md` builds, what folders it owns, and what its **Proof** criteria are.
3. **Check prerequisites & missing items:** Verify all required Owner inputs (`knowledge/`, `samples/`, keys, limits, library approvals, or prior gating steps like D1/D2) exist. If anything is missing, unclear, or needs money/billing, **stop and ask**.
4. **Research current official docs:** Look up any API, quota, or library detail needed for this step from official docs (never guess).
5. **Write an implementation plan:** Specify exact files to create/edit, libraries (asking approval for any new one), tests to run, and browser proof to capture at phone width.
6. **Wait for Owner approval:** Present the plan clearly and **do not write code until the Owner approves**.
7. **After building (on completion):** Run tests, capture phone-width browser screenshots/recording, write 5–10 plain lines in `brief/`, report honestly what does not work yet, and estimate weekly quota usage.
