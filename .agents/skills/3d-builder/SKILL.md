---
name: 3d-builder
description: >-
  Load when building or modifying the 3D house viewer, sun slider, before-and-after
  version toggle, or browser canvas fly-through video recording.
---

# 3D Builder Skill

Use this skill when working in `viewer-3d/` and integrating it into `app/`.

## Geometry Rules

- **Build strictly from confirmed plan data** of the selected version (never AI-generated geometry).
- Draw:
  - floors as flat slabs,
  - walls as boxes along room/building edges,
  - doors and windows as real openings cut into walls (counts and placements must match confirmed plan data),
  - each room labelled in the owner's chosen language (`en`, `hi`, `bn`),
  - simple sky and ground.
- **Floor height:** Use confirmed height from plan data; if missing, use the standard floor height stated in `knowledge/` (never an invented constant).
- Use the Owner-approved MIT-licensed library (`three`).

## Interactive Controls

- **Sun slider:** Displays time of day and moves directional sunlight + shadows across the real plot location and date using SunCalc (matching the pinned SunCalc azimuth/altitude convention).
- **Before and after:** Toggle between the **first confirmed version** and the **current version**.

## Fly-Through Recording

- Move the camera smoothly along a ~15-second path visiting main rooms in order.
- Label explicitly as **"preview walkthrough"** (never claim AI video).
- Record directly in the browser using `canvas.captureStream()` + `MediaRecorder` (selecting supported `video/mp4` or `video/webm` MIME type) and offer immediate file download—**never store video in Firestore**.
- **Browser compatibility guard:** Detect `typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined'` (e.g., iOS Safari lacks `captureStream()`). Where unsupported, hide the record button and display a plain-language explanation.
