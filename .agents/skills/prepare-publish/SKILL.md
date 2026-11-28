---
name: prepare-publish
description: >-
  Run (/prepare-publish) to verify the repository is clean, secret-free, and
  ready for GitHub push and Google AI Studio Build mode import/publish, and to
  write plain numbered steps for the Owner.
---

# /prepare-publish — Prepare Repository & Owner Publish Guide

Run before handing the repository to the Owner for GitHub → Google AI Studio import and Starter Tier publishing:

1. **Verify clean & safe repo:**
   - Run unit/integration tests and production build (`app`, `server`, `rule-engine`, `viewer-3d`).
   - Run `/safety-audit` to confirm zero keys, zero `.env` files tracked, zero hard-coded data, and zero banned words.
   - Check `git status` and `.gitignore` to ensure secrets, `node_modules/`, and temporary artifacts are excluded.
   - Confirm `firestore.rules` is deny-by-default with owner-only access and share-snapshot rules, and server relies on ephemeral disk-free state + AI Studio Secrets panel (`GEMINI_API_KEY` or expected secret env var).
2. **Write numbered plain-language Owner steps** covering:
   - Pushing/verifying the branch on GitHub.
   - Opening Google AI Studio → Build mode → `+` → **Import from GitHub**.
   - Enabling/verifying Firebase Auth + Firestore + `firestore.rules`.
   - Adding the Gemini API key in AI Studio's **Secrets** panel (never shared with the agent).
   - Clicking **Publish** (Starter Tier) and verifying the live URL on a phone over mobile data.
