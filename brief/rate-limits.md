# Day 0 D4 — Owner's Live Gemini Free-Tier Rate Limits

Captured from the Owner's Google AI Studio Rate Limit dashboard (`29 Nov 2026`):

| Model | Category | RPM | TPM | RPD |
| --- | --- | --- | --- | --- |
| `gemini-3.8-flash` (Gemini 3.8 Flash) | Text-out models | 5 | 250K | **20** *(observed from live API `429` error on Free Tier, resets ~1:00 PM IST / midnight Pacific)* |
| `gemini-4-hydrogen` (Gemini 4 Hydrogen) | Text-out models | 5 | 250K | *(not shown in cropped screenshot — check dashboard)* |
| `gemini-3.5-flash-lite` (Gemini 3.5 Flash Lite) | Text-out models | 15 | 250K | *(not shown in cropped screenshot — check dashboard)* |
| `gemini-3.8-live` (Gemini 3.8 Live) | Live API | Unlimited | 65K | *(not shown in cropped screenshot — check dashboard)* |

## Design Implications
- **Plan Reading & Reasoning (`5 RPM` on Flash / Hydrogen):** Queue/throttle calls carefully; never fire multiple concurrent calls from one user action; suggest **3 plan readings/day** per owner.
- **Finding Wording (`15 RPM` on Flash-Lite):** Use `gemini-3.5-flash-lite` (or `gemini-3.8-flash`) with deterministic template fallback if `429` or daily limit hits.
- **Live Voice (`65K TPM` on `gemini-3.8-live`):** Matches 2-minute audio+video session compression and reconnect strategy.
