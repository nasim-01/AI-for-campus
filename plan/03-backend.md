# 03 — Backend build (`server/`)

The contract is `02-architecture-and-contract.md`. This file is the build order. The map and admin pages are specced in `09-map-and-admin.md`.
Targets: read endpoints with seed + history by **13:30**, AI + engine by **14:00**, stats/claims by **14:15**.

## Step 0 — scaffold
```bash
mkdir server && cd server && npm init -y
npm i express cors dotenv openai zod
npm i -D tsx typescript @types/express @types/cors @types/node
```
- `package.json`: `"type": "module"`, `"dev": "tsx watch src/index.ts"`.
- ESM: there's no `__dirname`. Use `path.dirname(fileURLToPath(import.meta.url))`. The seed is at `../plan/05-seed-data.json` relative to `server/`.
- `.gitignore`: `.env`, `uploads/`, `ai-config.json`.
- `.env` (BYOK: fill in whatever keys you have; order = priority):
```
PORT=4000
AI_ORDER=openrouter,groq,google,openai
OPENROUTER_API_KEY=
OPENROUTER_VISION_MODEL=google/gemini-2.5-flash
OPENROUTER_TEXT_MODEL=google/gemini-2.5-flash
GROQ_API_KEY=
GROQ_VISION_MODEL=meta-llama/llama-4-scout-17b-16e-instruct
GROQ_TEXT_MODEL=llama-3.3-70b-versatile
GOOGLE_API_KEY=
GOOGLE_VISION_MODEL=gemini-2.5-flash
GOOGLE_TEXT_MODEL=gemini-2.5-flash
OPENAI_API_KEY=
OPENAI_VISION_MODEL=gpt-4o-mini
OPENAI_TEXT_MODEL=gpt-4o-mini
CUSTOM_BASE_URL=
CUSTOM_API_KEY=
CUSTOM_VISION_MODEL=
CUSTOM_TEXT_MODEL=
```
> **The model IDs above are suggestions. Check each one exists in the provider's current model list before the demo**, since IDs change often. A vision model must accept image input. Groq's vision lineup changes the most.

Base URLs:
| id | baseURL |
|---|---|
| openrouter | `https://openrouter.ai/api/v1` (optionally send headers `HTTP-Referer` and `X-Title: Backtrack`) |
| groq | `https://api.groq.com/openai/v1` |
| google | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| openai | `https://api.openai.com/v1` |
| custom | `CUSTOM_BASE_URL` (any OpenAI-compatible endpoint, e.g. Together, Mistral, DeepSeek, a local Ollama at `http://localhost:11434/v1`) |

## Step 1 — store, seed loader, history → `src/store.ts`, `src/history.ts`
- `resolveTime("HH:MM" | "-Nd HH:MM")` → an ISO string relative to today's local date.
- **Loader defaults** for any analysis field missing in the seed: `subcategory: category`, `secondaryColor: null`, `brand: null`, `model: null`, `material: null`, `condition: "good"`, `estimatedValue: "medium"`, `features: []`, `visibleText: []`, `urgency: "normal"`, `urgencyReason: null`, `suggestedDropoffPlaceId: null`, `confidence: 90`.
- Seed found posts: `metadata` = the found place's lat/lng, `accuracyM: 12`, `altitudeM: null`, `source: "device_gps"`, `capturedAt: foundAt`, plus computed fields. `custody` = `at_desk` if `heldAtPlaceId` is an official desk, else `with_finder`. `prediction` computed from history (Step 6). `returnedTo/returnedAt: null`.
- **History generator** (`historyModel` in the seed): use a seeded PRNG (mulberry32 with `seed`) so every reset gives the same numbers. For each of the last `days` days:
  - Number of lost = Poisson-ish around `lostPerWeekday` or `lostPerWeekendDay`. Number of found = lost × `foundPerLost`.
  - Category ~ `categoryWeights`. Place ~ `placeWeights` × `categoryPlaceBoost[category]`. Hour ~ `hourWeights`. Title ~ `titles[category]`, colour ~ `colors`.
  - Each lost is returned with probability `recoveryRate[category]`. Hours to return = lognormal(median `medianHoursToReturn[category]`, sigma `hoursSigma`). A returned lost gets a paired found post (same category/title/colour, found 0.5–6 h after it was lost, at the same or an adjacent place), and both get status `returned` / `resolvedAt`. `viaMatch` = PRNG < `aiAutoMatchShare`.
  - Extra unpaired found posts: if older than 30 days → `expired`; otherwise `open`, held at a desk per `heldAtForUnreturned`. These make the "held now" and "aging" panels.
  - Mark everything `synthetic: true`.
- `reset()`: reload the seed, regenerate history, clear uploads/notifications/matches/claims/events. `publicFound()` strips `secretDetail`/`secretQuestion` and sets `hasSecret`. Use it for **every** response containing a FoundPost.
- Geo helpers: `haversineM(a, b)`. `nearestPlace(lat, lng)` (≤ 200 m, else null). `floorEstimate(alt, place)` = `place.groundAltitudeM == null ? null : clamp(round((alt − ground) / 3.5), 0, floors − 1)`.

## Step 2 — read routes → `src/index.ts`
`cors()`, `express.json({ limit: "15mb" })`, static `/uploads`, `/map` → `public/map.html`, `/admin` → `public/admin.html`. Listen on **`0.0.0.0`** and print every LAN IPv4 URL at startup.
Routes: `/health`, `/places`, `/users`, `/demo/personal/:userId`, `GET /found` (exclude synthetic), `/found/:id`, `/lost`, `/matches`, `/notifications`, `POST /notifications/:id/read`, `/engine/events`, `POST /dev/reset`. `userId = req.header("x-user-id") ?? "u_elif"`.
Add a one-line request log: method, path, status, ms.

## Step 3 — AI provider chain → `src/ai/provider.ts`
```ts
import OpenAI from "openai";
import { z } from "zod";

type ProviderConfig = { id: string; baseURL: string; apiKey: string; visionModel: string | null; textModel: string; enabled: boolean };
let chain: ProviderConfig[] = loadFromEnv();          // AI_ORDER; skip entries without a key. ai-config.json (if present) overrides.
export function setChain(c: ProviderConfig[]) { chain = c; /* also write ai-config.json */ }

export async function callJSON<T>(opts: {
  task: string; schema: z.ZodType<T>; system: string; user: string;
  image?: { base64: string; mediaType: string };     // vision task if present
}): Promise<{ data: T; provider: string; ms: number }> {
  const candidates = chain.filter(p => p.enabled && (!opts.image || p.visionModel));
  for (const p of candidates) {
    const client = new OpenAI({ apiKey: p.apiKey, baseURL: p.baseURL, timeout: 15000, maxRetries: 0 });
    const model = opts.image ? p.visionModel! : p.textModel;
    const content: any = opts.image
      ? [{ type: "text", text: opts.user },
         { type: "image_url", image_url: { url: `data:${opts.image.mediaType};base64,${opts.image.base64}` } }]
      : opts.user;
    let messages: any[] = [
      { role: "system", content: opts.system + "\nRespond with a single JSON object only, matching the schema described." },
      { role: "user", content },
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      const t0 = Date.now();
      try {
        const r = await client.chat.completions.create({
          model, messages, temperature: 0.2, response_format: { type: "json_object" },
        });
        const text = r.choices[0]?.message?.content ?? "";
        const parsed = opts.schema.safeParse(JSON.parse(stripFences(text)));
        if (parsed.success) return { data: parsed.data, provider: `${p.id} · ${model}`, ms: Date.now() - t0 };
        messages = [...messages, { role: "assistant", content: text },
          { role: "user", content: "That JSON failed validation: " + parsed.error.message.slice(0, 500) + ". Return corrected JSON only." }];
      } catch (e) { pushEvent("provider_fallback", `${p.id} failed on ${opts.task}: ${String(e).slice(0, 120)}`); break; }
    }
  }
  throw new Error("all providers failed");   // the caller uses the rule-based fallback
}
```
- `stripFences` removes ```` ```json ```` fences (some models add them even in JSON mode).
- Some models reject `response_format`. If the error mentions it, retry once on the same provider without it (the prompt already asks for JSON).
- Describe the schema **in the prompt** as a compact JSON example with every field. Zod validates it. Don't rely on provider-specific `json_schema` support.
- **Never log or return the API keys.** `GET /admin/ai-config` masks them (`sk-…` + the last 4 characters).
- `POST /admin/ai-test`: one tiny text call per provider, returning ok/ms/error.

## Step 4 — AI tasks → `src/ai/tasks.ts`
Zod schemas mirror `ItemAnalysis` from `02` exactly. Use `.nullable()` for nullable fields and z.enum for category/condition/estimatedValue/urgency. Prompts are in `02` → AI tasks.
- `analyzeImage(image, metadata, hint)`: put the place list (id + short + isOfficialDesk), the computed nearest place, floor and capture time in the prompt. Post-validate: `suggestedDropoffPlaceId` must be an official desk id, else null.
- `analyzeText(text)`: for "add my item" without a photo and for lost reports typed by hand.
- `scoreCandidates(target, candidates)`: target + ≤ 25 candidates as compact JSON (id, title, category, colour, brand, model, features, place short, time).
- `assist(payload)`: map every placeId to its short name and floor, include the current time, the engine's existing matches for the guessed item, and open found posts in the item's category. Post-process server-side: drop unknown ids, sort, join posts with `publicFound`, top 3 retrace. If the best match is ≥ 80, set `retrace = []` and `suggestLostReport = false`.
- `judgeClaim(secretDetail, secretQuestion, answer)`.
- `insights(stats)`: cache for 5 min.
- **Rule-based fallbacks** (no AI): `analyzeImage` → returns 503 with `{ error: "AI unavailable, fill the form manually" }` (the app shows an empty form). `scoreCandidates` → visual = keyword Jaccard × 100. `assist` → keyword matches + retrace = [last signal place, longest visit after it, next visit]. `judgeClaim` → `unsure` (staff decide). `insights` → 3 template sentences built from the top category, top place and peak hour.

## Step 5 — engine + write routes → `src/engine.ts`
- `POST /ai/analyze`: compute the metadata fields (nearest place, distance, floor), call `analyzeImage` or `analyzeText`, compute `prediction` (Step 6), and return `{ analysis, metadata, prediction, provider, ms }`.
- `POST /found`: save the photo to `uploads/<id>.jpg` (strip any `data:` prefix), set custody, prediction and karma +1, `enqueue({type:"found", id})`. Respond immediately. `console.log` the secretDetail/secretQuestion (server terminal only) so the presenter can answer the live claim. If the held place is an official desk, notify the staff user for that desk (`desk_intake`).
- `POST /lost`: save, then `enqueue({type:"lost", id})`.
- **Worker** (a single async loop draining the queue): candidates = the opposite collection, open, non-synthetic, category compatible, newest 25 → `scoreCandidates` (or the fallback) → the probability model from `02` → upsert `Match` (keep the highest) → notify at ≥ 70 (owner: "Possible match for your AirPods", body: "93% · found at Library study hall, floor 2 · held at Library desk") and set the lost report to `matched` → push an EngineEvent ("Scored f_… against 6 lost reports in 1.9 s via groq · best 93% → notified Elif").
- **Cache** the visual score per (foundId, lostId) pair.
- **Sweep** every 60 s: recompute time/location parts from the cache, and notify on any newly crossed threshold.
- `POST /claims`: the found post must be open. Run `judgeClaim`. If custody is `at_desk` → status `pending_staff` and notify the desk's staff (`claim_update`). Otherwise AI approve → `approved` and AI reject → `rejected`; `unsure` → `pending_staff` (any staff). On `pending_staff`, the found status becomes `claim_pending`. Push an EngineEvent `claim_judged`.
- `POST /claims/:id/decision` (role staff or admin, else 403): set `staff`, the status, `pickupCode` = a random 4 digits on approve, the found post → `returned` (returnedTo/At), the claimant's open lost report for this match → `returned` with resolvedAt, finder karma +5. Notify the claimant ("Approved: pick up at Library desk · code 4821") and the finder ("Elif got her AirPods back. +5 karma"). On reject, the found post goes back to `open`. Push an EngineEvent `staff_decision`. **The staff decision overrides the AI verdict.**
- `GET /claims`: staff/admin get all; students get their own.

## Step 6 — stats + map → `src/stats.ts`
- `GET /stats?days=60`: compute every `Stats` field from all records (synthetic + real). Recovery rate = returned lost / all lost. Median hours = resolvedAt − createdAt over returned lost. heldNow = open found posts with custody at_desk. aiAutoMatchShare = returns with `viaMatch` (history) or a confirmed Match (real) / all returns.
- `prediction(category, placeId)`: recoveryRate and median for that category (blend in the place's rate when it has ≥ 5 records), basis = "Based on N <category plural> on campus in the last 60 days".
- `GET /map/points`: lost → at the lost place (`lastSeenPlaceId` or `likelyPlaceIds[0]`), found → at the found place, held → one point per desk with weight = count held now. Jitter each point ±15 m (seeded) so the heat looks natural. `focus` → `retrace` points at those places.
- `GET /stats/insights` → `insights(stats)`.

## Done checklist
- [ ] `/health` loads in **the phone's browser** via the LAN IP and lists providers
- [ ] `/stats` has non-zero numbers in every section, and they're identical after `/dev/reset`
- [ ] `/found` never contains `secretDetail` (grep the response)
- [ ] `/ai/analyze` on a real photo returns the full analysis with masked names, a secret question, urgency and a prediction
- [ ] Remove the first provider's key → the same call succeeds on the second and an EngineEvent shows the fallback
- [ ] Scene 1: `/assist` "I can't find my student ID" with Elif's demo day → `f_id_card` probability ≥ 80
- [ ] Scene 2: `/assist` "where are my airpods" → no match ≥ 80 (the `f_airpods3` decoy scores low: wrong model, a place she never visited, found before her last signal), retrace[0] = `library-study`
- [ ] Scene 3: `POST /lost` (AirPods) → `POST /found` (Can, library-study, a real AirPods photo) → within ~5 s Elif has a ≥ 70 notification and the Match has a breakdown
- [ ] Claim at a desk → `pending_staff` → staff approve → pickup code, the post is `returned`, both notifications exist
- [ ] All providers disabled → everything still responds through the fallbacks
