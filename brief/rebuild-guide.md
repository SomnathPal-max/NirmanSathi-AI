# NirmanSathi Rebuild Guide (From Scratch in Plain Words)

Follow these steps if you ever want to rebuild and launch **NirmanSathi** from zero on a fresh computer using only free accounts.

---

## What You Need (All Free, No Card)
- **Node.js (v20 or newer)** and **Git** installed on your computer.
- A free **GitHub** account.
- A free **Google AI Studio** key (`GEMINI_API_KEY`) from `https://aistudio.google.com/`.
- A free **Firebase Spark Plan** project (`https://console.firebase.google.com/`).
- A free **Render** account (`https://render.com/`).

---

## Step 1 — Get the Code
1. Open a terminal and clone the repository:
   ```bash
   git clone https://github.com/SomnathPal-max/NirmanSathi-AI.git
   cd NirmanSathi-AI
   ```
2. Install packages (keep dev tools included for TypeScript and Vite build):
   ```bash
   npm install --include=dev
   ```

---

## Step 2 — Create a Fresh Firebase Spark Project
1. In Firebase Console, click **Add project** and name it (stay on the free **Spark** tier).
2. Enable **Firestore Database** in Standard mode (`Production mode`), then paste the full contents of `firestore.rules` into **Firestore → Rules** and click **Publish**.
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Under **Project Settings → Your apps**, click the **Web (`</>`)** icon to register a web app and copy `apiKey`, `authDomain`, `projectId`, and `appId`.
5. Under **Authentication → Settings → Authorized domains**, add both `localhost` and your future `*.onrender.com` web address.

---

## Step 3 — Add Your Local Secret File (`.env`)
1. In the repository folder, create a file named `.env` (never push this file to GitHub):
   ```env
   GEMINI_API_KEY=your_free_google_ai_studio_key
   FIREBASE_API_KEY=your_firebase_web_api_key
   FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_APP_ID=your_firebase_app_id
   ```
2. Check health locally by running:
   ```bash
   npm run typecheck
   npm test
   npm run build
   npm start
   ```
3. Open `http://localhost:3000/` full-screen on your laptop.

---

## Step 4 — How Rules & Knowledge Work (Adding More Cities Later)
- All checked dimensions and by-law clauses live as plain Markdown/text files inside `knowledge/<city>/` (for Kolkata: `knowledge/kolkata/kmc-building-rules-2009.md`, `nbc-2016-part3.md`, and `eco-niwas-samhita-part1.md`).
- To add another city later without changing checking logic, add a folder `knowledge/<city-name>/` with sourced rule tables, regenerate/extend `rule-engine/knowledgeBrowser.ts`, and re-run `npm test`.

---

## Step 5 — Publish Live on Render (Free Tier)
1. Push your repository to GitHub (confirm `.gitignore` hides `.env`).
2. In Render, create a new **Web Service** connected to your GitHub repo on the **Free** plan:
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
3. Add `GEMINI_API_KEY`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, and `FIREBASE_APP_ID` under Render **Environment Variables**.
4. Click **Create Web Service**. When live, open your `https://<your-app>.onrender.com/` address and verify all 3 status pills read **Ready**.
