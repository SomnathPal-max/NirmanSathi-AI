# Day 0 Research Note (Section 11 of requirements.md)

Date checked: 28 November 2026

## 1. Antigravity → GitHub → Google AI Studio → Starter Tier
- **Official pages:** Google AI Studio documentation — *Build mode*, *Publish to Starter Tier*, and *GitHub integration*.
- **Findings:**
  - In AI Studio Build mode, click the `+` (Add files) menu next to the prompt input and choose **Import from GitHub**; project settings allow linking the repository for two-way sync.
  - Click **Publish** (top-right) and choose **Google Cloud Starter Tier**.
  - Starter Tier requires a personal Google account with **no active or prior paid Google Cloud billing** (Workspace, Education, and Nonprofit accounts are ineligible).
  - Starter Tier caps at **2 active full-stack web apps**, **1 Cloud Run region**, single running server instance with ephemeral disk, and deploys to a Cloud Run `.run.app` address (D1 will confirm the exact URL shown on the Owner's account).

## 2. Firebase Auth & Firestore inside Starter Tier
- **Official pages:** Google AI Studio — *Firebase integration in Build mode*, *Starter Tier quotas*; Firebase — *Cloud Firestore Quotas* (`firebase.google.com/docs/firestore/quotas`), *Firebase Authentication* (`firebase.google.com/docs/auth`).
- **Findings:**
  - AI Studio Build mode provisions Firebase Authentication and Cloud Firestore automatically (generating config such as `firebase.ts` and `firestore.rules`).
  - Starter Tier uses a shared quota group across AI Studio apps: **1 GiB stored**, **10 GiB/month egress**, **40,000 writes/day**, **50,000 reads/day**, **50,000 real-time updates/day** (standard Firebase Spark Plan docs list **20,000 writes/day** and **20,000 deletes/day**).
  - Exhausting any daily quota throws `resource-exhausted` and pauses database operations until ~midnight Pacific Time.

## 3. Firestore Document Size Limit & Image Storage
- **Official page:** Firebase — *Cloud Firestore Quotas* (`firebase.google.com/docs/firestore/quotas`).
- **Findings:**
  - Maximum document size is **1 MiB (1,048,576 bytes)** including field names, values, and structure overhead (document path max 6 KiB; field name max 1,500 bytes).
  - Base64 encoding inflates raw bytes by ~33%, so each shrunk image stored in a Firestore document must stay well below **~700–750 KB** raw (target 150–400 KB WebP/JPEG) in its own subcollection document, or split into chunk documents if needed.

## 4. Free Gemini Models, Rate Limits, Structured Outputs, Image & PDF Input
- **Official pages:** Gemini API — *Models*, *Rate limits*, *Structured outputs*, *Document processing*, *Image understanding* (`ai.google.dev/gemini-api/docs/...`); Google AI Studio *Rate Limit Dashboard* (`aistudio.google.com/rate-limit`).
- **Findings & Flagged Risks:**
  - **Model deprecation conflict:** `gemini-2.5-pro` is **deprecated** (requests auto-route to `gemini-3.8-flash` or hit `0 RPD` on free keys). Current free-tier-capable models include `gemini-3.8-flash`, `gemini-3.5-flash-lite`, and `gemini-4-hydrogen` (verify exact availability in Owner's D4 Rate Limit Dashboard).
  - Rate limits are **per project** across **RPM, TPM, RPD** (resetting midnight PT) and change dynamically (`gemini-3.8-flash` free limits can be tight, e.g., ~5 RPM / 20 RPD reported). **D4 must record the Owner's live numbers.**
  - Free tier supports **Structured Outputs** (`responseMimeType: "application/json"` + `responseSchema`), image inputs, and PDF inputs (up to 1,000 pages; 50 MB inline). Free-tier inputs may be used by Google to improve products.

## 5. Live Voice With Server-Side Key, Session Limits & Reconnect
- **Official pages:** Google AI Studio — *Live API Overview*, *Ephemeral Tokens*, *Session Management*, *Model Card: Gemini 3.8 Live* (`aistudio.google.com/docs/live-api/...`).
- **Findings:**
  - **Chosen approach:** Option (a) **Ephemeral tokens** (`v1beta` `authTokens` with short `expire_time`) minted on our server after verifying Firebase Auth + owner quota, so the browser connects directly over WebSocket using `@google/genai` without proxying audio/video through the single Cloud Run instance and without exposing `GEMINI_API_KEY`.
  - Audio input: 16-bit PCM mono 16 kHz (`audio/pcm;rate=16000`); audio output: 24 kHz PCM mono; video input: JPEG frames `<= 1 FPS`.
  - Session limits: **15 min** audio-only, **2 min** audio+video (128k context), **~10 min** WebSocket connection lifetime.
  - Reconnect: Enable `contextWindowCompression` + `sessionResumption` (`sessionResumptionUpdate.newHandle` + `goAway` handling) and persist site-walk step state so completed photos are never re-asked.

## 6. Live Model Hindi & Bengali Support
- **Official pages:** Google AI Studio — *Live API Overview*, *Live API Capabilities Guide*.
- **Findings:** `gemini-3.8-live` supports 70+ to 99 languages natively, including **Hindi** and **Bengali**, with `systemInstruction` language guidance and transcriptions. Real-world speech quality must still be verified by the Owner in **D6**.

## 7. Open-Meteo Terms, Request Format & Credit Link
- **Official pages:** Open-Meteo — *Terms & Privacy* (`open-meteo.com/en/terms`), *Air Quality API* (`open-meteo.com/en/docs/air-quality-api`), *Geocoding API* (`open-meteo.com/en/docs/geocoding-api`).
- **Findings:**
  - Free for non-commercial use up to **10,000 calls/day** with no API key.
  - Licensed under **CC BY 4.0**; visible credit link to `https://open-meteo.com/` (plus CC BY 4.0 / Copernicus CAMS) is required next to displayed data.
  - Endpoints:
    - Air quality: `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=...&longitude=...&current=pm2_5,pm10,european_aqi,us_aqi`
    - Geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=...&count=5&language=en`

## 8. SunCalc Angle Convention
- **Official page:** `mourner/suncalc` GitHub README (`github.com/mourner/suncalc`).
- **Findings:**
  - **`suncalc` v2.0.0+:** returns `altitude` and `azimuth` in **degrees**, with `azimuth` measured **clockwise from North** (`0° = N`, `90° = E`, `180° = S`, `270° = W`).
  - **`suncalc` v1.x (e.g., 1.9.0):** returns **radians**, with `azimuth` measured **from South toward West** (`0 = S`).
  - Pin the installed version and add unit tests against known Kolkata sun angles.

## 9. Free Open-Source 3D Library
- **Official pages:** Three.js (`threejs.org`, `github.com/mrdoob/three.js`).
- **Findings:** **Three.js** (`three`, **MIT License**) is completely free, open-source, renders to `<canvas>` for `captureStream()`, and has strong mobile WebGL support. Requires Owner approval before adding to `package.json`.

## 10. Browser Canvas-to-Video Recording & Browser Support
- **Official pages:** MDN Web Docs — `HTMLCanvasElement.captureStream()` and `MediaRecorder`.
- **Findings:**
  - Use `canvas.captureStream(30)` with `MediaRecorder` and `MediaRecorder.isTypeSupported(...)` (`video/mp4`, `video/webm;codecs=vp9`, `video/webm;codecs=vp8`, `video/webm`).
  - **Supported:** Chrome, Edge, Firefox, and Samsung Internet on laptop/desktop and Android.
  - **Not supported:** **iOS Safari / all iOS browsers** (WebKit does not implement `HTMLCanvasElement.captureStream()`). Detect capability at runtime and hide the button on unsupported browsers with a plain-language note.
