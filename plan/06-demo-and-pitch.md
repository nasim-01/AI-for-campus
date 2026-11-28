# 06 — Demo and pitch (≈ 4 minutes; if the limit is 3, cut scene 2)

## On stage
| Device | Who | Shows |
|---|---|---|
| **Phone** (mirrored: `scrcpy` for Android, AirPlay/QuickTime for iPhone) | **Elif**, student/owner | Trail, Ask, Map, notifications, claim + pickup code |
| **Laptop, browser tab 1** (the app's web build) | **Can**, finder | Snap & Post with the AI analysis + metadata |
| **Laptop, browser tab 2** `/admin` | **Ayşe** (staff) → **Murat** (admin) | Claims queue, engine feed, map, analytics |

- **The physical item:** real white AirPods Pro (if you use another item, edit `it_airpods` in `05-seed-data.json` to describe it).
- Before starting: `/dev/reset` → phone: Me → Reset demo → Load demo day. The server terminal is visible to the presenter (it prints the secret detail the AI picked).
- Laptop + phone on the same hotspot. The map needs internet for tiles.

## Script
**0:00 — Hook (20 s)**
"Hands up if you've lost something on this campus this semester." *(Count.)* "Your kimlik, your AirPods, your bottle. You end up walking back through
every building, or posting in a group where it's buried in minutes. And the university has no idea how big this problem is."

**0:20 — Solution (15 s)**
"This is **Backtrack, the AI that remembers where you left it.** It's built for PAÜ, on PAÜ's real buildings."

**0:35 — Scene 1: instant match (35 s)** *(phone)*
- The Trail tab: "This is Elif's day: Engineering, the Fuat Sezgin library on floor 2, the yemekhane, the sports hall. It stays on her phone."
- Ask → chip **"Lost my student ID"** → a 94% match card. "Found at the yemekhane at 13:32, now at the Security lost-and-found desk."
  Point at the bars: "Visual, location, time and attributes. Her card was last swiped at the yemekhane at 13:07."

**1:10 — Scene 2: retrace (30 s)** *(phone)*
- Chip **"Lost my AirPods"** → "It ignored the other AirPods found yesterday at the Medical Faculty: wrong model, and a building she never visited."
- The retrace card + mini map: *Library study hall, floor 2, 72%: they last connected at 12:52, six minutes before she left.* → **Post lost report**.

**1:40 — Scene 3: the live find (60 s)** *(laptop tab 1 → phone → laptop tab 2)*
- A teammate holds up the AirPods: "Can just found these in the library."
- **I found something** → photo → the **AI analysis** appears: model, condition, value, features, confidence. "And look at the metadata: GPS, altitude, it estimates floor 2, nearest building. It predicts electronics found here are usually claimed within a day."
- Held at: Library desk (suggested by the AI) → **Post** → "matching in the background…"
- **Elif's phone buzzes**: "93% possible match for your AirPods." Tap → **This is mine** → answer the secret (check the server terminal beforehand) → "AI verified 88%. Waiting for the Lost & Found desk."
- Laptop tab 2 (**Ayşe, staff**): the claim is in the queue with the AI's verdict and reasoning. "The AI advises, the desk decides." → **Approve** → the phone shows **pickup code 4821 at the Library desk**.

**2:40 — Scene 4: campus intelligence (50 s)** *(laptop tab 2, switch to Murat)*
- The KPI row: recovery rate, median time to return, items held now.
- The map heat layer: "This is where PAÜ loses things: the library study halls and the yemekhane at lunchtime." Show the held-at badges on the desks.
- The category chart + hour strip. Then **AI insights**: read one out loud.
- The engine feed: "Every post is scored in the background. Here's the one we just did."
- The providers panel: "Bring your own key: OpenRouter, Groq, Google. If one goes down, the next takes over."

**3:30 — Business + close (25 s)**
"Students use it free. **Universities pay** a per-campus licence: a digital intake log instead of the paper book, less work for the desk, and data on
where things get lost. BYOK means the university controls the AI cost. Next: dorms, the PAÜ hospital, airports and malls. Backtrack: never lose it for long."

## Rehearsal checklist
- [ ] Two full runs with a reset between them. Time it.
- [ ] Scene 3 with the real item scores ≥ 70. Read the secret detail in the server log and plan the answer.
- [ ] The phone's sound/vibration is on, DND off, brightness max, battery > 50%.
- [ ] **Screen-record one clean run** as a backup.

## Backup plan
| Failure | Do this |
|---|---|
| The phone can't reach the server | Settings → API URL → a tunnel URL (`npx localtunnel --port 4000`, or ngrok). Or run the phone's part in a second browser window as Elif. |
| Expo Go won't load | `npx expo start --tunnel`, or do everything on the web build. |
| An AI provider is slow or down | The chain fails over automatically, and the engine feed shows it. Say so: "and that's the failover working." |
| All AI is down | Rule-based fallbacks still match and the desk still approves. Play the backup video for the analysis part. |
| No internet for map tiles | The markers and heat still render on a blank background. Keep going. |

## Judge Q&A
- **Privacy?** The trail is on the phone only and goes out only inside one assist request, which isn't stored. OCR masks names. Secret details are never public.
- **Fake claims?** A secret detail from the photo, judged by AI, **plus** staff confirmation and pickup in person with a code. Staff can always override the AI.
- **Why would finders post?** It takes 10 seconds, the AI fills everything in, karma rewards finders, and the desk staff post every intake too.
- **Is the Bluetooth/card data real?** Simulated for the demo. Real GPS works now. Card swipes would come from PAÜ's card system and Bluetooth from the phone OS. *Be honest.*
- **How does matching work?** A probability from AI semantic similarity (50%) + location vs your trail (20%) + time plausibility (15%) + attribute rules (15%), with hard constraints, re-scored in the background.
- **Which AI?** Any OpenAI-compatible provider, BYOK, in a priority chain: OpenRouter, Groq, Google Gemini, OpenAI or custom, with a rule-based fallback.
- **Is the dashboard data real?** 60 days of realistic synthetic history for the demo. In a pilot it fills from real intake.
- **Money?** A university licence, then other venues with lost-and-found desks.
