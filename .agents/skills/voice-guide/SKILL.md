---
name: voice-guide
description: >-
  Load when building or debugging the Gemini Live voice walk for site study,
  including ephemeral tokens, audio/video streaming, reconnects, and typed fallback.
---

# Voice Guide Skill

Use this skill when building Feature 6's Live voice walk (`server/` token minting + `app/` WebSocket client).

## Architecture & Security

- **Never expose the Gemini API key in the browser.** Mint a short-lived **ephemeral token** on `server/` (`v1beta` `authTokens` with short `expire_time`, after checking Firebase Auth and the owner's daily allowance) and connect from the browser over WebSocket (`gemini-3.8-live`).
- Audio input: raw 16-bit PCM mono 16 kHz (`audio/pcm;rate=16000`). Audio output: 24 kHz PCM mono. Video: JPEG frames at `<= 1 FPS`.

## Conversation Flow

- **One request at a time, short sentences.** Guide the owner step-by-step: north side → east → south → west → road → neighbours → tall buildings → trees → monsoon water marks → compass → three questions.
- Ask for a retake if a camera frame is dark or blurry.
- Speak and understand **English, Hindi, and Bengali** (respecting any language limitations recorded in `brief/` from Day 0 D6).

## Session Limits & Reconnection

- Gemini Live audio+video sessions end after ~2 minutes (and WebSocket connections ~10 minutes).
- Enable `contextWindowCompression` and `sessionResumption`, monitor `goAway` and `sessionResumptionUpdate`, and persist completed step progress in client/Firestore state.
- Reconnect automatically from the exact unfinished step without re-asking already captured items.

## Mandatory Typed Fallback

- If voice fails, permission is denied, quota is full, or a language is flagged typed-only in `brief/`, open the **typed site-study form** immediately at the same step with the same questions. Save all voice notes into the site study record.
