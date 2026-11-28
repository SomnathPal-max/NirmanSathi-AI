# Day 0 — Owner Action Checklist (Plain Steps)

Follow these steps in order. **D1 and D2 must work before we build any features.**

## D1 — Check Starter Tier Eligibility in Google AI Studio
1. Open [Google AI Studio](https://aistudio.google.com/) and sign in with a **personal Gmail** that has **never** had a Google Cloud billing account or card attached.
2. Open **Build mode**.
3. Create a tiny test app (any one-sentence prompt) and click **Publish** (top-right).
4. Confirm **Google Cloud Starter Tier** is offered (no card requested) and opens at a public URL.
5. Tell the agent the result and the public URL format (`.run.app`, etc.). *(If Starter Tier is not offered, stop and tell the agent before doing anything else.)*

## D2 — Connect the Smoke-Test App via GitHub + AI Studio + Firebase
1. Create a **private GitHub repository** for NirmanSathi and share the repo URL (or push the local branch):
   ```powershell
   git add .
   git commit -m "Step S and Day 0 smoke test"
   git remote add origin <YOUR_PRIVATE_GITHUB_REPO_URL>
   git push -u origin main
   ```
2. In AI Studio **Build mode**, click **`+` (Add files)** next to the prompt box → **Import from GitHub** and pick your repository.
3. Ask Build mode to **Enable Firebase** (Firebase Authentication with **Anonymous Sign-In** + Cloud Firestore) and make sure `firestore.rules` from this repo is applied.
4. Open AI Studio's **Secrets** panel and add `GEMINI_API_KEY` (never paste keys into code or chat).
5. Click **Publish** → **Starter Tier**.
6. Open the live public URL full-screen on your laptop:
   - Type a short test note and click **Save & Read 1 Firestore Record**,
   - Confirm all status badges show **Ready**.
   *(Sign-in is removed for now; if Firestore says Anonymous sign-in is disabled, enable Anonymous sign-in in Firebase Console → Authentication → Sign-in method.)*

## D4 — Copy Your Live Free-Tier Rate Limits
1. Open `https://aistudio.google.com/rate-limit`.
2. Copy the real `RPM`, `TPM`, and `RPD` numbers shown for:
   - `gemini-3.8-flash`
   - `gemini-4-hydrogen`
   - `gemini-3.5-flash-lite`
   - `gemini-3.8-live`
3. Paste or save those numbers in `brief/rate-limits.md` (or tell the agent).

## D5 — Plan Reader Model Comparison (Once Sample Plan Is Ready)
1. Put your Kolkata rule files in `knowledge/` and your sample plan + hand-written ground truth + answer key in `samples/`.
2. Tell the agent whether to compare `gemini-3.8-flash` against `gemini-4-hydrogen` (or `gemini-3.5-flash-lite`), since `gemini-2.5-pro` is deprecated on current Gemini docs.

## D6 — Live Voice Playground Test (Hindi & Bengali)
1. In AI Studio Playground, select `gemini-3.8-live` with microphone + camera enabled.
2. Speak short site-walk prompts in **Hindi** and **Bengali**.
3. Tell the agent how clearly each language worked (any language that struggles will automatically use the typed form).
