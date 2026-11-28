---
name: demo-run
description: >-
  Run (/demo-run) to walk the complete owner journey in a real browser at phone
  width with screenshots and a recording, verifying end-to-end real behavior.
---

# /demo-run — Laptop Full-Screen End-to-End Browser Walkthrough

Walk the complete NirmanSathi owner journey in a real browser (using the `browser` subagent) at laptop full-screen viewport width (e.g., `1440×900` or `1280×800`):

1. Confirm target URL (local dev server or live Starter Tier URL) is running.
2. Walk the owner journey in order, capturing screenshots at each stage and a session recording:
   - First screen: safety line, language switch (`en` / `hi` / `bn`), consent notice (no sign-in screen while sign-in is deferred).
   - Create project → upload a real test plan + optional location → enter needs/notes → shrink & save → refresh to verify persistence.
   - AI plan reading → overlay & confirm screen (low-confidence prompts) → confirm version.
   - Rule checks & four-part findings (with sources and units).
   - Site study (photos, 3 questions, location, Open-Meteo hint + credit link, SunCalc sun path, voice walk / typed fallback).
   - Accept a fix → verify new version created and all 6 checks re-run.
   - 3D model → sun slider → before/after switch → fly-through button (or honest unsupported-browser note).
   - Share link → open read-only link without sign-in → turn off sharing → verify access revoked.
   - Second-account isolation check & Delete-my-data verification (where applicable).
3. Report honestly what passed, what failed, and attach screenshots/recording paths.
