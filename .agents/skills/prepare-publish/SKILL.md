---
name: prepare-publish
description: >-
  Run (/prepare-publish) to verify the repository is clean, secret-free, and
  ready for GitHub push and Render + Firebase Spark Plan deploy, and to write
  plain numbered steps for the Owner.
---

# /prepare-publish — Prepare Repository & Owner Publish Guide

Run before handing the repository to the Owner for GitHub → Render deployment:

1. **Verify clean & safe repo:**
   - Run unit/integration tests (`npm.cmd test`), `tsc --noEmit`, and production build (`npm.cmd run build`).
   - Run `/safety-audit` to confirm zero keys, zero `.env` files tracked, zero hard-coded data, and zero banned words.
   - Check `git status` and `.gitignore` to ensure secrets, `node_modules/`, and temporary artifacts are excluded.
   - Confirm `firestore.rules` is deny-by-default with owner-only access and share-snapshot rules, and server relies on ephemeral disk-free state + Render Environment Variables (`GEMINI_API_KEY`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID`).
2. **Write numbered plain-language Owner steps** covering:
   - Pushing `main` to GitHub (`SomnathPal-max/NirmanSathi-AI`).
   - Ensuring Firestore Rules (`firestore.rules`) and Firebase Auth Authorized Domains match `https://nirmansathi-ai.onrender.com/`.
   - Verifying Render Build Command (`npm install --include=dev && npm run build`) and Start Command (`npm start`), plus all 5 Environment Variables.
   - Triggering/checking Render deploy and verifying the live URL full-screen on a laptop.
