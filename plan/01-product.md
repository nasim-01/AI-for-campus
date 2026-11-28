# 01 — Product: Backtrack

## One-liner
**Backtrack is the AI that remembers where you left it.** It's built for **Pamukkale Üniversitesi (PAÜ), Kınıklı campus**.
Your phone keeps a private trail of your day. Finders post a found item with one photo. A background matching engine ranks every
found item against every lost report by the probability that it's the same object. Claims are checked by AI and confirmed by the campus
lost-and-found desk. The university gets a live map and analytics of what gets lost, where and when.

## The problem
- Everyone on campus loses things: student IDs (needed for the yemekhane, the library turnstile and exams), earbuds, bottles, chargers, keys.
- Today: a drawer at the security office nobody checks, WhatsApp/Telegram/Instagram posts that get buried, or walking back through every building.
- Two separate failures: **(1)** *you don't remember where you lost it* and **(2)** *finders, owners and the desk never connect*.
- The university has **no data** on any of it: what's lost, where, how often, or how long items sit unclaimed.

> For the pitch, get one real number at the venue (a show of hands, or ask PAÜ security how many items they hold). **Don't invent statistics.**

## Features (all P0 features must be visible in the demo)

### P0 — the demo
| # | Feature | What it does | Where it shows in the demo |
|---|---|---|---|
| 1 | **AI image analysis with full metadata** | One photo → title, category/subcategory, colour, brand/model, material, condition, value tier, features, **OCR of visible text (names masked)**, urgency + reason, AI confidence, a suggested official drop-off desk, and a **secret verification detail** kept off the listing. Captured with it: **GPS lat/lng ± accuracy, altitude ± accuracy → estimated floor**, heading, time, nearest building + distance, source (GPS/EXIF). Plus a **prediction**: "ID cards found here are usually claimed within 5 h · 82% get back to their owner" (from campus history). | Scene 3: Can's Snap & Post on the laptop |
| 2 | **Background matching engine** | Every new found post or lost report is queued and scored against every open candidate. **Probability = 50% AI visual/semantic similarity + 20% location + 15% time + 15% attributes**, with hard rules (found before last seen → impossible). Re-scored every 60 s as time passes. Notifies the owner at ≥ 70%. | Scene 3: the phone buzzes. The admin dashboard's live engine feed. The "Why we think it's yours" bars. |
| 3 | **Ask Backtrack (AI assistant)** | "I lost my AirPods" → match cards with probabilities, or a **retrace** that ranks where you most likely left it (place + floor + reason) on a mini map → a one-tap lost report. | Scenes 1 and 2 |
| 4 | **Private trail** | Today's places (with floor) + item signals (Bluetooth last connected, ID card swipes at the turnstile/yemekhane). **Stored only on the phone.** It's sent only inside the one assist request, and the server doesn't store it. Simulated in the demo, with a real GPS mode available. | Scene 2 |
| 5 | **Smart campus map** | Real PAÜ buildings. Layers: **heatmap of lost-item frequency**, lost markers, found markers, **items accumulated at each desk** (count badges), your trail, retrace guesses. Live updates. | The Map tab on the phone, the admin dashboard |
| 6 | **Secure ownership claims** | The owner answers a question about the secret detail → the **AI judges** (verdict + confidence + reason) → **the lost-and-found desk staff confirm or override** (staff always take precedence) → a **4-digit pickup code** at the desk. | Scene 3 ending: Ayşe approves on /admin, the code appears on Elif's phone |
| 7 | **Campus intelligence dashboard** (staff/admin) | KPIs (lost, found, returned, recovery rate, median time to return, held now, AI auto-match share), the map, most-lost categories, time to return by category, when things get lost (hour/weekday), 30-day trend, places table, aging items, **AI-written insights**, claims queue, live engine feed, **BYOK AI providers panel**. 60 days of realistic history. | Scene 4 |
| 8 | **Found board** | A public feed of found items (no secrets), with held-at and status. | Background |

### P1 — if time
- Real foreground GPS trail with floor from altitude (`04` Step 4).
- Local push notification on the phone, on top of the in-app banner.
- Satellite tile toggle on the map.

### Non-goals
- Real auth (a user switcher instead), background location, real Bluetooth/card-swipe integrations (simulated, and said so honestly), deployment, Turkish localisation of the UI (place names are already Turkish).

## How each judging metric is hit
| Metric | Our answer |
|---|---|
| **Real problem** | Universal and frequent. A lost PAÜ ID blocks meals, the library and exams. Two failures (memory + connection) and zero institutional data. |
| **Creativity** | Memory-first retrace, an AI secret-detail anti-fraud check, altitude → floor, the AI-plus-human claim chain, a heatmap of campus "loss hotspots". |
| **Tech / AI** | Multimodal vision with OCR + PII masking, a hybrid probabilistic matching engine (AI semantics + spatial + temporal + attribute rules) running in the background, spatiotemporal reasoning for the retrace, AI claim judging, AI analytics insights, **a BYOK multi-provider chain with automatic failover** (OpenRouter → Groq → Google → OpenAI → rule-based). |
| **Applicability** | Built on PAÜ's real buildings and its real lost-and-found desk workflow. Works for a single user on day one (the retrace). Runs on any phone and in any browser. |
| **Marketability** | Free for students. **Universities pay** a per-campus licence for the dashboard, a digital intake log that replaces the paper book, and less desk workload. BYOK keeps AI costs on the institution's own contract. Then: dorms, hospitals (the PAÜ hospital is on the same campus), airports, malls, events. |
