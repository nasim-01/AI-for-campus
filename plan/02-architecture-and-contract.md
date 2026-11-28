# 02 — Architecture and API contract (SOURCE OF TRUTH)

Everything else in `plan/` builds against this file. If something here has to change, change it here first.

## Stack (decided)
| Part | Choice | Why |
|---|---|---|
| Student app (phone + web) | **Expo** (React Native, TypeScript, `expo-router`), `npx create-expo-app@latest` | One codebase runs in **Expo Go** on the phone and in the browser (`npx expo start --web`). |
| Map | **Leaflet + leaflet.heat** in one static page `server/public/map.html`, embedded with `react-native-webview` on the phone and an `<iframe>` on the web | Real tiles, markers and a heatmap that work the same on phone, web and the admin dashboard. No native map setup. |
| Admin dashboard | **Static `server/public/admin.html`** (vanilla JS + Chart.js from a CDN) served by the backend at `/admin` | The fastest way to get charts on a big screen. The admin uses a laptop, not the phone. |
| Backend | **Node 20+ · Express · TypeScript via `tsx`** | No build step. |
| Storage | In-memory, loaded from `plan/05-seed-data.json` at boot, plus a **synthetic 60-day history** generated deterministically at boot; `POST /dev/reset` | No database. Rich analytics data. A clean demo state every rehearsal. |
| Images | base64 in JSON → `server/uploads/` → `/uploads/<file>` | |
| AI | **BYOK, any OpenAI-compatible API** via the `openai` npm SDK with a custom `baseURL`. Primary **OpenRouter** and **Groq**, then **Google Gemini** (OpenAI-compatible endpoint), **OpenAI**, or any custom base URL. Providers are tried **in order** with automatic fallback, and finally a rule-based fallback. | The institution brings its own keys. Nothing is locked to one vendor, and the demo survives a provider outage. |
| Network | Laptop runs the server on `0.0.0.0:4000`. Phone and laptop on the **same phone hotspot**. | No deploy. |

## Campus
**Pamukkale Üniversitesi (PAÜ), Kınıklı Yerleşkesi, Denizli.** The official campus map opens at 37.7371 N, 29.1026 E.
The seed uses the university's gate and venue points. Indoor services use their host building's coordinates. The library and Rectorate share a building. [Coordinate sources and footprint checks](campus-locations.md)

## Repo layout
```
/plan                  ← these docs
/server
  src/index.ts         express app + routes
  src/store.ts         in-memory store, seed loader, time resolution, reset
  src/history.ts       deterministic synthetic history generator (60 days)
  src/ai/provider.ts   BYOK provider chain (OpenAI-compatible), JSON calls, fallback, telemetry
  src/ai/tasks.ts      analyzeImage, analyzeText, scoreCandidates, assist, judgeClaim, insights
  src/engine.ts        background matching engine (queue + sweep) + probability model
  src/stats.ts         analytics for the dashboard and predictions
  src/types.ts         COPY of the types below
  public/map.html      Leaflet map (layers via query string)
  public/admin.html    admin / lost-and-found dashboard
  uploads/
  .env
/app
  app/                 expo-router screens
  src/api.ts  src/types.ts (COPY)  src/storage.ts  src/theme.ts (from 07)
```

## Roles (no real auth; who's calling is the `x-user-id` header)
| User | id | Role | Used on |
|---|---|---|---|
| Elif | `u_elif` | student, the **owner** | the phone |
| Can | `u_can` | student, the **finder** | the laptop browser (the app's web build) |
| Ayşe | `u_ayse` | **staff**, the lost-and-found desk at Campus Security (`deskPlaceId: "security"`) | `/admin` |
| Murat | `u_murat` | **admin** (Öğrenci İşleri / Dean of Students) | `/admin` |
| Others | `u_*` | background students in the seed and history | — |

**Precedence rule:** the AI judges every claim first, but **a staff/admin decision always overrides the AI**. An item held at an official desk is only released after staff approve the claim.

## Data types (`types.ts`, copied to both sides)
```ts
export type Category =
  | "electronics" | "id_card" | "keys" | "bottle" | "bag"
  | "clothing" | "wallet" | "book" | "stationery" | "other";
export type Role = "student" | "staff" | "admin";

export interface Place {
  id: string; name: string; short: string;     // name = official Turkish name, short = English label
  lat: number; lng: number;
  floors: number;                              // 1 = single storey
  groundAltitudeM: number | null;              // for floor estimation; null = unknown
  isDropoff: boolean;                          // sensible "left it at" spot
  isOfficialDesk: boolean;                     // staffed lost & found (staff approval needed)
}

export interface User { id: string; name: string; role: Role; karma: number; deskPlaceId?: string; }

/** Captured on the device when the photo is taken (or read from EXIF). */
export interface CaptureMetadata {
  lat: number | null; lng: number | null; accuracyM: number | null;
  altitudeM: number | null; altitudeAccuracyM: number | null;
  headingDeg: number | null;
  capturedAt: string;                           // ISO
  source: "device_gps" | "exif" | "manual";
  // computed by the server:
  nearestPlaceId: string | null; distanceToPlaceM: number | null;
  floorEstimate: number | null;                 // from altitude vs place.groundAltitudeM (3.5 m per floor), or the manual pick
}

/** AI image or text analysis. */
export interface ItemAnalysis {
  title: string;                    // "White AirPods Pro case"
  category: Category;
  subcategory: string;              // "wireless earbuds"
  color: string; secondaryColor: string | null;
  brand: string | null; model: string | null;
  material: string | null;          // "plastic", "leather"
  condition: "new" | "good" | "worn" | "damaged";
  estimatedValue: "low" | "medium" | "high";
  features: string[];               // distinctive, visible features
  visibleText: string[];            // OCR: any text/logos visible (names partially masked by the AI: "E*** Y***")
  publicDescription: string;        // 1–2 sentences, safe to show (NO secret detail)
  secretDetail: string | null;      // one detail only the owner would know; NEVER public
  secretQuestion: string | null;    // a question about secretDetail that doesn't reveal it
  keywords: string[];
  urgency: "high" | "normal";       // high = ID card, keys, wallet, medication, laptop
  urgencyReason: string | null;     // "Student ID is needed for the dining hall and library"
  suggestedDropoffPlaceId: string | null;
  confidence: number;               // 0–100, the AI's confidence in the identification
}

/** Non-AI prediction from historical stats for this category + place. */
export interface Prediction {
  claimLikelihood: number;          // 0–100, historical recovery rate
  expectedHoursToClaim: number | null; // historical median
  basis: string;                    // "Based on 38 ID cards found on campus in the last 60 days"
}

export type FoundStatus = "open" | "claim_pending" | "returned" | "expired";
export interface FoundPost {
  id: string; finderId: string;
  analysis: Omit<ItemAnalysis, "secretDetail" | "secretQuestion">;   // public view
  hasSecret: boolean;
  photoUrl: string | null;
  metadata: CaptureMetadata;
  foundPlaceId: string; foundAt: string;
  heldAtPlaceId: string; heldNote: string;      // where it is now
  custody: "with_finder" | "at_desk";           // at_desk if heldAtPlaceId is an official desk
  prediction: Prediction;
  status: FoundStatus;
  returnedTo: string | null; returnedAt: string | null;
  createdAt: string;
  synthetic?: boolean;                          // history records; hidden from the public board
}

export type LostStatus = "open" | "matched" | "returned" | "closed";
export interface LostReport {
  id: string; ownerId: string; itemId: string | null;
  analysis: ItemAnalysis;                        // owner's own (secret included, owner-only)
  lastSeenAt: string | null; lastSeenPlaceId: string | null;
  likelyPlaceIds: string[];                      // ranked, from the AI retrace
  status: LostStatus; createdAt: string; resolvedAt: string | null;
  synthetic?: boolean;
}

/** Owned item. LOCAL on the device. */
export interface OwnedItem extends ItemAnalysis { id: string; photoUrl: string | null; }
/** Trail visit. LOCAL on the device. */
export interface TrailVisit { placeId: string; start: string; end: string; floor?: number; note?: string; }
/** Passive item hint. LOCAL on the device (simulated in the demo). */
export interface ItemSignal {
  itemId: string; at: string; placeId: string;
  kind: "bluetooth" | "card_swipe" | "photo_checkin" | "manual"; text: string;
}

export interface MatchBreakdown { visual: number; attributes: number; location: number; time: number; } // each 0–100
export interface Match {
  id: string; foundId: string; lostId: string;
  probability: number;              // 0–100: the chance this is the same physical item (see the probability model)
  breakdown: MatchBreakdown;
  reason: string;                   // 1 sentence from the AI
  status: "suggested" | "notified" | "dismissed" | "confirmed";
  createdAt: string;
}

export interface Claim {
  id: string; foundId: string; claimantId: string; answer: string;
  ai: { verdict: "approve" | "reject" | "unsure"; confidence: number; reason: string; provider: string };
  staff: { decision: "approved" | "rejected"; by: string; at: string; note: string } | null;
  status: "pending_staff" | "approved" | "rejected";
  pickupCode: string | null;        // 4 digits, set when approved
  createdAt: string;
}

export interface Notification {
  id: string; userId: string;
  kind: "match" | "claim_update" | "item_returned" | "desk_intake";
  title: string; body: string;
  foundId: string | null; lostId: string | null; claimId: string | null;
  read: boolean; createdAt: string;
}

export interface RetraceGuess { placeId: string; probability: number; reason: string; floor?: number; }

export interface AssistResponse {
  reply: string;                    // ≤ 3 short sentences
  itemId: string | null;
  matches: (Match & { post: FoundPost })[];   // probability >= 50, sorted desc
  retrace: RetraceGuess[];          // top 3; empty if a match >= 80
  suggestLostReport: boolean;
  lostDraft: ItemAnalysis | null;
  provider: string;                 // "groq · llama-…" or "fallback"
}

export interface EngineEvent {      // for the dashboard's live "Match engine" feed
  id: string; at: string;
  kind: "scored" | "notified" | "sweep" | "claim_judged" | "staff_decision" | "provider_fallback";
  text: string;                     // "Scored f_123 against 7 lost reports in 1.8 s · best 93% → notified Elif"
  ms?: number; provider?: string;
}

export interface Stats {
  kpis: {
    lostTotal: number; foundTotal: number; returnedTotal: number;
    recoveryRate: number;           // % of lost reports returned
    medianHoursToReturn: number;
    heldNow: number;                // found items open at desks right now
    activeMatches: number; aiAutoMatchShare: number; // % of returns that began as an engine match
  };
  byCategory: { category: Category; lost: number; found: number; returned: number; recoveryRate: number; medianHoursToReturn: number | null }[];
  byPlace: { placeId: string; lost: number; found: number; heldNow: number }[];
  byHour: number[];                 // 24 buckets, lost reports by hour lost
  byWeekday: number[];              // 7 buckets, Mon..Sun
  daily: { date: string; lost: number; found: number; returned: number }[]; // last 30 days
  aging: { foundId: string; title: string; heldAtPlaceId: string; days: number }[]; // open > 7 days, oldest first
  topFinders: User[];
}

export interface MapPoint {
  lat: number; lng: number;
  kind: "lost" | "found" | "held" | "retrace";
  weight: number; placeId: string; title: string; at: string; id: string;
}
```

## Thresholds
- **probability >= 80**: strong match. Notify the owner. Assist doesn't suggest a lost report.
- **70–79**: notify as "possible match".
- **50–69**: shown in assist and on the dashboard, no notification.
- **< 50**: hidden.

## Probability model (`engine.ts`)
```
visual     = AI semantic score: are these the same physical object? (0–100, from scoreCandidates)
attributes = rules: category equal 40 + colour match 30 (fuzzy: "navy"≈"blue") + brand equal 30; brand unknown on either side → 15
location   = found place == likelyPlaceIds[0] → 100, [1] → 75, [2] → 55, == lastSeenPlaceId → 100,
             otherwise 100 · exp(-distanceMeters / 400)
time       = found before lastSeenAt → 0 (impossible); found within 6 h after → 100; then linear decay to 30 at 72 h
probability = round(0.50·visual + 0.20·location + 0.15·time + 0.15·attributes)
             if time == 0 → min(probability, 20);  if category differs and neither is "other" → min(probability, 25)
```
Show the four parts as bars in the UI ("Why we think it's yours"). It's a visible piece of the technical depth.

## Background matching engine
- In-process FIFO queue. `POST /found` and `POST /lost` **enqueue** a job and return immediately (`matching: "queued"`).
- Worker: prefilter candidates (open, category compatible, ≤ 25 newest) → one `scoreCandidates` AI call → compute the probability model → upsert `Match` rows → notify per the thresholds → push an `EngineEvent`.
- **Sweep** every 60 s re-scores open lost reports against found posts from the last 72 h (the time decay changes), with no new AI call if a cached visual score exists for that pair.
- A notification normally reaches the phone within ~5 s of a post (queue + AI + 4 s poll).

## REST API
Base `http://<laptop-ip>:4000`. JSON. CORS `*`. Body limit 15 MB. Errors `{ error }`. User = `x-user-id`.

| Method & path | Body / query | Returns |
|---|---|---|
| `GET /health` | — | `{ ok, providers: {id, model, ok}[] }` |
| `GET /places` · `GET /users` | — | `Place[]` · `User[]` |
| `GET /demo/personal/:userId` | — | `{ items: OwnedItem[], trail: TrailVisit[], signals: ItemSignal[] }` with times resolved to today |
| `POST /ai/analyze` | `{ imageBase64, mediaType, metadata?: Partial<CaptureMetadata>, hint? }` or `{ text }` | `{ analysis: ItemAnalysis, metadata: CaptureMetadata, prediction: Prediction, provider: string, ms: number }`. The server fills nearestPlace/distance/floorEstimate. |
| `GET /found` | `?status=open\|all` (default open; synthetic records excluded) | `FoundPost[]` newest first |
| `GET /found/:id` | — | `FoundPost` |
| `POST /found` | `{ analysis: ItemAnalysis, metadata: CaptureMetadata, imageBase64?, mediaType?, foundPlaceId, foundAt?, heldAtPlaceId, heldNote }` | `{ post: FoundPost, matching: "queued" }`. Finder +1 karma. |
| `GET /lost` | (current user) | `LostReport[]` |
| `POST /lost` | `{ itemId, analysis, lastSeenAt, lastSeenPlaceId, likelyPlaceIds }` | `{ report: LostReport, matching: "queued" }` |
| `GET /matches` | `?lostId=` or `?foundId=` or (current user's) | `(Match & { post: FoundPost })[]` desc |
| `POST /assist` | `{ message, items, trail, signals, history? }` | `AssistResponse`. The trail is **not stored**. |
| `POST /claims` | `{ foundId, answer }` | `Claim`. The AI judges at once. Status `pending_staff` if custody is at_desk, else AI approve → `approved` and AI reject → `rejected`. |
| `GET /claims` | `?status=pending_staff` (staff/admin) or the current user's | `(Claim & { post: FoundPost, claimant: User })[]` |
| `POST /claims/:id/decision` | `{ decision: "approved"\|"rejected", note }` (staff/admin only) | `Claim`. On approve: pickupCode, found → `returned`, lost → `returned`, finder +5 karma, notify the claimant and finder. |
| `GET /notifications` | `?since=` | `Notification[]` newest first |
| `POST /notifications/:id/read` | — | `{ ok }` |
| `GET /stats` | `?days=60` | `Stats` |
| `GET /stats/insights` | — | `{ insights: string[], provider }`: 3–5 AI-written insights from `Stats` (cached 5 min) |
| `GET /map/points` | `?layers=lost,found,held&days=30&focus=placeId,placeId` | `MapPoint[]` (synthetic history included) |
| `GET /engine/events` | `?since=` | `EngineEvent[]` (last 50) |
| `GET /admin/ai-config` · `POST /admin/ai-config` | `{ providers: ProviderConfig[] }` | the provider chain, **keys masked** (`sk-…a1b2`) |
| `POST /admin/ai-test` | — | `{ results: { id, ok, ms, error? }[] }`: pings each provider |
| `POST /dev/reset` | — | `{ ok }`: reload the seed, regenerate history, clear uploads |
| `GET /map` · `GET /admin` | static | `public/map.html` · `public/admin.html` |

`ProviderConfig = { id: "openrouter"|"groq"|"google"|"openai"|"custom", baseURL: string, apiKey: string, visionModel: string|null, textModel: string, enabled: boolean }`

## AI tasks (`ai/tasks.ts`). Every task returns JSON validated with zod.
| Task | Needs vision | Output | Prompt essentials |
|---|---|---|---|
| `analyzeImage` | yes | `ItemAnalysis` | A campus lost-and-found listing. Be specific (colour, brand, model, material, wear, stickers, text). OCR any visible text, but **mask personal names and ID numbers** (first letter + `***`). Put exactly ONE non-obvious distinctive detail in `secretDetail`, leave it out of `publicDescription`, and ask about it in `secretQuestion` without revealing it. Set `urgency` high for IDs, keys, wallets, laptops and medication. Pick `suggestedDropoffPlaceId` from the given official desks. Include the place list and capture metadata in the prompt. |
| `analyzeText` | no | `ItemAnalysis` | Same fields, from the owner's own description. |
| `scoreCandidates` | no | `{ results: { id, visual, reason }[] }` | "Score 0–100 whether each candidate is the SAME physical object as the target. Contradicting colour/brand/model → < 30. Matching distinctive features → 85+. One sentence reason, mentioning the decisive feature." |
| `assist` | no | raw AssistResponse fields | Identify the item. Check the given matches first (already scored by the engine). If none ≥ 80, reason over the trail: last signal (place + time + floor), time spent at each place, places visited after it. Top 3 places with probabilities summing to ~100. Warm, concrete, ≤ 3 sentences, with times and place names. |
| `judgeClaim` | no | `{ verdict, confidence, reason }` | Compare the claimant's answer with secretDetail. Lenient on wording, strict on substance. "unsure" if vague. |
| `insights` | no | `{ insights: string[] }` | Given `Stats` JSON, write 3–5 specific, actionable insights for campus administrators (numbers, places, hours). No fluff. |

**Provider chain:** for each task, try the enabled providers in order (skip providers without a `visionModel` for vision tasks). Use `response_format: { type: "json_object" }`, `temperature: 0.2` and a 15 s timeout. Parse with zod. On a parse failure, retry once on the same provider with the error appended; on any other failure move to the next provider. When all fail, use the **rule-based fallback** (keyword/attribute scoring, the retrace heuristic, `judgeClaim` → "unsure" so staff decide). Every response records `provider` ("groq · <model>" or "fallback"), and every fallback pushes an `EngineEvent{kind:"provider_fallback"}`.
