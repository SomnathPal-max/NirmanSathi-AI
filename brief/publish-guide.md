# NirmanSathi Publish Checklist (Render Free Web Service + Firebase Spark Plan)

Use these numbered steps in order to publish the finished app on `https://nirmansathi-ai.onrender.com/`. No credit card or billing account is needed.

---

## 1. Confirm GitHub Repository Is Up to Date
1. Repository: `https://github.com/SomnathPal-max/NirmanSathi-AI` on branch `main`.
2. Verify `.env` and `serviceAccountKey*.json` are **not** committed (already excluded by `.gitignore`).
3. Confirm the latest commits (including Step 11 and Step 12) are pushed cleanly to `origin/main`.

---

## 2. Update Firebase Spark Plan Settings (Free Tier)
1. Open the Firebase Console for project **`nirmansathi-ai`**.
2. **Publish Firestore Rules:**
   - Go to **Build → Firestore Database → Rules**.
   - Copy the full contents of [`firestore.rules`](../firestore.rules) into the Rules editor and click **Publish**.
   - This enables owner-private `sessions/{sessionId}/...` rules, immutable `versions` update protection with owner deletion for **Delete my data**, and token-gated `shares/{shareToken}` rules.
3. **Check Authentication:**
   - Go to **Build → Authentication → Sign-in method** and ensure **Anonymous** is enabled.
   - Go to **Build → Authentication → Settings → Authorized domains** and confirm `nirmansathi-ai.onrender.com` is listed (add it if missing).

---

## 3. Configure & Deploy on Render (Free Web Service)
1. Open your Render Dashboard (`nirmansathi-ai` Web Service) connected to `SomnathPal-max/NirmanSathi-AI` (`main`).
2. Under **Settings → Build & Deploy**, verify:
   - **Runtime:** `Node`
   - **Instance Type:** `Free`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
3. Under **Environment → Environment Variables**, ensure these keys exist (no quotes around values):
   - `GEMINI_API_KEY` — your free Google AI Studio key (stays strictly on the server)
   - *(Optional 2nd backup)* `ANTHROPIC_API_KEY` — used only when Google Gemini fails or is unavailable (stays strictly on the server)
   - *(Optional 3rd backup — free local / self-hosted Ollama only, no paid Ollama Cloud)* `OLLAMA_BASE_URL` — set to `http://127.0.0.1:11434` when running locally on your PC (or a private tunnel URL if exposing your local Ollama to Render), with local vision model `qwen3-vl:8b` or `gemma4:e4b` (`OLLAMA_PLAN_MODEL` / `OLLAMA_FAST_MODEL`)
   - `FIREBASE_API_KEY` — Firebase Web app `apiKey`
   - `FIREBASE_AUTH_DOMAIN` — `nirmansathi-ai.firebaseapp.com`
   - `FIREBASE_PROJECT_ID` — `nirmansathi-ai`
   - `FIREBASE_APP_ID` — Firebase Web app `appId`
   - *(Optional, only if using a named Firestore DB)* `FIREBASE_FIRESTORE_DATABASE_ID`
4. Click **Manual Deploy → Deploy latest commit** (or wait for auto-deploy from `main`).

---

## 4. Smoke-Check Live Public Site Full-Screen (`1440×900`)
1. Open `https://nirmansathi-ai.onrender.com/` in a full-screen laptop browser (allow ~30–50 s on first open if the free Render instance slept).
2. Confirm **Service Status & Free Limits** shows `Ready` for Server health, Database (Firestore), and Server Gemini key.
3. Once live, notify your agent to run `/demo-run` against `https://nirmansathi-ai.onrender.com/` to complete all checks in `requirements.md` §10.
