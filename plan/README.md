# Backtrack — plan

> **Backtrack: the AI that remembers where you left it.** Lost and found for **Pamukkale Üniversitesi (PAÜ), Kınıklı campus**.
> A private trail of your day, one-photo AI listings with full metadata, a background probabilistic matching engine, a smart campus
> heatmap, AI-plus-staff ownership claims, and a campus intelligence dashboard.

Hackathon "AI for Campus" · **hard deadline 15:00 (GMT+3)** · AI is BYOK via any OpenAI-compatible provider (OpenRouter, Groq, Google, OpenAI, custom).

## Files
| File | Contents |
|---|---|
| `01-product.md` | Concept, features (all P0s are visible in the demo), non-goals, how each judging metric is hit |
| `02-architecture-and-contract.md` | **Source of truth:** stack, campus, roles, data types, probability model, engine, REST API, AI tasks + provider chain |
| `03-backend.md` | Backend build order: store + history generator, provider chain (code), AI tasks, engine, claims, stats |
| `04-app.md` | Student app build order (Expo, phone + web): screens, metadata capture, map embed, notifications |
| `05-seed-data.json` | Demo data for 13 PAÜ service locations with [verified building and gate coordinates](campus-locations.md), users and roles, Elif's day, found board, lost reports and the 60-day history model |
| `06-demo-and-pitch.md` | ~4-minute script (4 scenes), rehearsal checklist, backup plan, judge Q&A |
| `07-design-system.md` | Visual direction, `theme.ts` tokens, CSS variables for the web pages, fonts, components, motion |
| `08-screen-specs.md` | Every screen + the admin dashboard: mockups, states, microcopy, navigation, demo polish, cut list |
| `09-map-and-admin.md` | `map.html` (Leaflet layers + heat) and `admin.html` (dashboard panels, data, refresh, build order) |

Precedence when docs disagree: **02 → 08 → 07 → 09 → 03/04 → 01**.

## Workstreams and clock (GMT+3)
| Time | Backend (`03`) | Student app (`04`, `07`, `08`) | Map + dashboard (`09`) | People |
|---|---|---|---|---|
| now–13:30 | Scaffold, seed + history, read routes, provider chain | Scaffold, theme, plumbing, Trail + Found screens on seed data | `map.html` with places + heat from `/map/points` | Get API keys (OpenRouter + Groq at least) and check the model IDs. Install Expo Go. Put everything on the hotspot. **Verify the PAÜ building coordinates.** |
| 13:30–14:00 | AI tasks, `/ai/analyze`, engine + matches + notifications | Snap & Post (metadata + analysis), Ask, Map tab | Admin: KPI row, map iframe, claims queue | Pick the real demo item and test the photo analysis |
| 14:00–14:20 | Claims + staff decision, `/stats`, insights, fallbacks | Claim flow + pickup code, the notification banner, Me/Settings | Charts, insights, engine feed, providers panel | Test on the real phone |
| **14:20** | **FEATURE FREEZE: only fixes from here** | | | |
| 14:20–14:45 | Fixes | Fixes | Fixes | Rehearse twice with resets. **Record a backup video.** |
| 14:45–15:00 | — | — | — | Submit |

## Scope rule
Build in the order given in each doc. If you're late, cut from the **cut list in `08`** and the **build order in `09`**. Never cut: the photo analysis + metadata, the match probability + breakdown, the map heat layer, the claim + staff approval, the KPI row + category chart, AI insights.

## Setup prerequisites
- Node 20+, npm. Expo Go on the demo phone. API keys in `server/.env` (see `03` Step 0). **Never put keys in the app.**
- The phone and laptop on the **same phone hotspot** (venue Wi-Fi often blocks device-to-device traffic). Internet is needed for AI and map tiles.
