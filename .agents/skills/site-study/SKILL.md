---
name: site-study
description: >-
  Load when building or updating the site study workflow: plot photos, three site
  questions, location lookup, Open-Meteo air quality hint, SunCalc sun path, and site hints.
---

# Site Study Skill

Use this skill when working on Feature 6 (`app/`, `server/`, and site-hint integration with findings).

## Components

1. **Photo checklist (shrunk in browser before Firestore save):**
   - Four sides of the plot (North, East, South, West),
   - Road in front,
   - Neighbours,
   - Tall buildings nearby,
   - Trees,
   - Monsoon water marks,
   - Compass shot.
   Keep compressed photos well below the 1 MiB Firestore document cap (target long side ~1,024 px).
2. **Quick questions & extra environment notes:**
   - Does water collect in the monsoon?
   - Is the road noisy?
   - Which way does the wind blow?
   - Extra environment details field (e.g., nearby smoke, flood drain, noise) with a **"Must check"** toggle so marked items are guaranteed to appear in the findings (worded as `"hints from your photos and answers"`).
3. **Location:** Use browser geolocation permission or a typed area/city name resolved via Open-Meteo Geocoding API (`geocoding-api.open-meteo.com/v1/search`), showing the resolved place and letting the owner correct it.
4. **Air quality hint (Open-Meteo):**
   - Call Open-Meteo Air Quality API from the server (`air-quality-api.open-meteo.com/v1/air-quality`), cached at most once per project per day.
   - Label clearly: **"regional hint, not a reading at your plot"**.
   - Display the mandatory CC BY 4.0 credit link (`https://open-meteo.com/`).
   - If Open-Meteo fails, show `"Air hint unavailable right now."` and continue the rest of the study.
5. **Sun path:** Compute in browser via SunCalc using the confirmed coordinates and date.
6. **Site hints & findings integration:**
   - Photo-based hints (from a free Gemini model) and question/sun answers are always worded as **"hints from your photos and answers"**, never as measured facts.
   - Site study results can enrich or add notes to review findings (e.g., west-facing bedroom window or noisy road side).
