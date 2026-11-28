# 08 — Screen specs

Screen-by-screen build spec for the Expo app and the two web pages (`/map`, `/admin`). It uses `02` for data and the API, `07` for the
look, and `06` for the demo. Every token and component name (`colors.*`, `space[n]`, `radius.*`, `type.*`, `size.*`, `motion.*`, Header,
Card, MatchCard, ScoreRing, ProbabilityRing, BreakdownBars, RetraceCard, TimelineItem, ChatBubble, QuickReplyChip, PrimaryButton,
SecondaryButton, FAB, NotificationBanner, EmptyState, LoadingState, Badge, CategoryEmoji, AnalysisPanel, MetadataPanel, PickupCode,
LayerChips, StatTile) is defined in **`07`, and `07` wins on any visual detail.** This file sets no colour values. Field names are `02`'s.

**Cast.** Elif (`u_elif`, owner, the phone). Can (`u_can`, finder, the app's web build on the laptop). Ayşe (`u_ayse`, staff at
Security · Lost & Found, `/admin`). Murat (`u_murat`, admin, `/admin`). Campus: PAÜ Kınıklı, Denizli.

**Mockup legend:** `○` is the hollow magenta control circle (`colors.accent`). `◎` is the latest-visit double ring. `(1)` is a filled
rank-1 ring, and `(2)`/`(3)` are hollow rank rings. `[94]` is the ScoreRing, `((93))` the ProbabilityRing. `○ Backtrack` is the AI speaker
mark. `[🎧 …]` is a signal chip or a CategoryEmoji tile; emoji appear **only** there. `{icon}` is an Ionicon. `[ … ]` is a button or input.
`( … )` is a chip. `▇▇▇░░` is a bar.

## House rules (every screen)
- **Voice.** App chrome speaks to the user ("you"). Backtrack's chat bubbles speak as "I". Short, concrete copy with times and place names.
  Sentence case, no ALL-CAPS. Loading text ends in "…". No "Oops", "Sorry" or exclamation marks.
- **Meta lines.** No middle-dot joins (`07` §7.4). Use separate caption lines or a comma: "Found at Dining hall, 13:32".
- **Times.** 24 h `HH:MM` in `type.time`. "Yesterday" only when it isn't today. Format with `Intl.DateTimeFormat`.
- **Floors.** Show a floor whenever it's known: "Library study hall, floor 2". Floor 0 reads "ground floor".
- **Errors.** Never raw errors. A network failure says *"Couldn't reach Backtrack. Check Me → Server address."* with **Try again**.
- **AI offline.** When `provider === "fallback"` (or a reason starts with `"Keyword match"`), add Badge `tone="neutral"` "Keyword match, AI
  offline" to that card. Nothing else changes, so the demo survives.
- **Staff over AI.** Anywhere a claim shows an AI verdict, the copy says the desk decides: the AI verdict is a recommendation, the staff
  decision is final and overrides it (`02` precedence rule).
- **Accessibility** (`07` §6). Targets ≥ `size.touch`. Icon-only controls get an `accessibilityLabel`. Match strength is text as well as
  colour. `accessibilityLiveRegion="polite"` on AI replies, the banner and claim status. Enter submits text inputs on web.
- **Motion.** Only `07` §5. Entrance motion is only for a new AI result. Lists and screens just appear.

---

## 1. Trail — `app/(tabs)/index.tsx`
**Purpose:** show Elif's private day so the AI's answers feel grounded. **Scene 1 opener** ("This is Elif's day…").
```
┌────────────────────────────────────┐
│ Today's trail             [Elif ▾] │  Header: title + user pill
│ Tuesday 1 December, 6 places       │  subtitle (today's date)
│ 08:35  ○  Main Gate                │  TimelineItem
│        │  Got off the dolmuş, 10 min│  note + duration (two Texts)
│ 08:45  ○  Engineering              │
│        │  Data Structures, 1 h 35 min│
│ 11:05  ○  Library desk             │
│        │  [🪪 ID swipe at the turnstile 11:05]  signal chip (accentSoft)
│ 11:08  ○  Library study hall       │
│        │  Floor 2, 1 h 50 min      │  TrailVisit.floor
│        │  [🎧 AirPods last connected 12:52] (Last seen)  Badge tone="ai"
│ 13:05  ○  Dining hall              │
│        │  Lunch, 35 min            │
│        │  [🪪 ID swiped to pay 13:07] (Last seen)
│ 13:50  ◎  Sports hall, 40 min      │  latest = double ring, no line below
│        {lock-closed} Stored only on this phone │
│ [{search} I lost something       ] │  PrimaryButton full, pinned
├────────────────────────────────────┤
│ Trail   Ask   Map   Found   Me     │
└────────────────────────────────────┘
```
**Layout:** `Screen` → Header (title "Today's trail", subtitle = full date plus place count, `right` = user pill → `/me`) → one
TimelineItem per `TrailVisit`. The place line is `place.short`; when `visit.floor` is set, the first note line is "Floor {n}" (or
"Ground floor"). Signals attach to the visit whose `[start, end]` contains `signal.at`; signal text is verbatim from the seed. The newest
signal per `itemId` gets Badge `tone="ai"` "Last seen". → privacy line → pinned PrimaryButton with `space[4]` above the tab bar.

| State | What shows |
|---|---|
| Empty | EmptyState `icon="footsteps-outline"`. "No trail yet." / "Backtrack keeps a private list of where you've been today, so it can retrace your steps when something goes missing." / **Load demo day**. |
| Loading | The button is `loading`: "Loading Elif's day…" (current user's name). |
| Success | The timeline renders at once, with no entrance animation. |
| Error | Caption "Couldn't load your day. Check Me → Server address." + SecondaryButton **Try again**. |
| Can, Ayşe, Murat | EmptyState body "Can is the finder in this demo. Head to Found to hand something in." Action **Open Found**. Staff/admin: "Ayşe works the desk. Open /admin on the laptop." |

**Interactions:** **Load demo day** → `GET /demo/personal/:userId` → save `items`, `trail`, `signals` to AsyncStorage → render.
**I lost something** → `/ask`. A signal chip → `/ask?q=Lost my AirPods` (prefills, doesn't send). A place name → `/map?focus=<placeId>`.

---

## 2. Ask Backtrack — `app/(tabs)/ask.tsx` (the hero screen)
**Purpose:** one sentence in, match, retrace and lost report out. **Scenes 1 and 2.**

Scene 1, after the chip **Lost my ID**:
```
│ ○ Backtrack                        │
│ "Good news: someone found your     │  AssistResponse.reply (bubble)
│ student ID at the Dining hall at   │
│ 13:32. It's at Security · Lost &   │
│ Found now."                        │
│ ┌────────────────────────────────┐ │  MatchCard (Card tone="ai")
│ │ [🪪 ]  (Strong match)    [94]  │ │
│ │        Student ID card, PAÜ    │ │  analysis.title
│ │        Found at Dining hall,   │ │  foundPlaceId, foundAt
│ │        13:32                   │ │
│ │        Held at Security · Lost │ │  heldAtPlaceId
│ │        & Found                 │ │
│ │ (Urgent)                       │ │  Badge lost: analysis.urgency high
│ │ Same blue PAÜ card holder; found│ │  match.reason
│ │ 25 min after you paid there.   │ │
│ │       [ Why 94? ] [ This is mine ] │  text link + SecondaryButton
│ └────────────────────────────────┘ │
│ (Lost my ID) (Lost my AirPods) (Wh…│  QuickReplyChip row
│ [What did you lose?…      ] [{send}]│
```
Scene 2, after **Lost my AirPods** (no match ≥ 80; `retrace` filled):
```
│ "Nobody has handed in your AirPods │  reply bubble: names the decoy
│ Pro yet. The pair found yesterday  │  f_airpods3 and rules it out
│ at the Medical Faculty are 3rd gen,│
│ not yours. They last connected in  │
│ the Library study hall, floor 2,   │
│ at 12:52."                         │
│ ┌────────────────────────────────┐ │  RetraceCard (Card tone="ai")
│ │ Where you probably left it     │ │
│ │ ┌────────────────────────────┐ │ │  mini map, size.miniMap tall
│ │ │  (1)●       (2)○    (3)○   │ │ │  /map?layers=retrace&focus=…
│ │ └────────────────────────────┘ │ │
│ │ (1)  Library study hall   72%  │ │
│ │      Floor 2                   │ │  RetraceGuess.floor
│ │      ██████████████████░░░░░░  │ │
│ │      AirPods last connected here at 12:52; you left at 12:58.
│ │ (2)  Dining hall          18%  │ │  ████░░░░  "Your next stop, 35 min."
│ │ (3)  Sports hall          10%  │ │  ██░░░░░░  "Your last stop today."
│ └────────────────────────────────┘ │
│ [{megaphone-outline} Post lost report] │ PrimaryButton full
│ Backtrack watches the board and pings you when it turns up.  caption
```
**Layout:** Header ("Ask Backtrack", subtitle "Checks the found board first, then your trail.", `right` **Clear**) → a `FlatList` that
auto-scrolls to the newest turn. An AI turn is a ChatBubble, up to 3 MatchCards (`matches`, desc), the RetraceCard (if `retrace.length`),
then the **Post lost report** block (if `suggestLostReport && lostDraft`). The chip row and input bar sit below, in `KeyboardAvoidingView`.
- **Mini map** (top of the RetraceCard): a WebView/iframe of `${apiUrl}/map?layers=retrace&focus=<retrace placeIds in rank order>&embed=1&compact=1&height=180`,
  height `size.miniMap`, `borderRadius: radius.md`, `overflow: "hidden"`, not scrollable (`pointerEvents="none"`). Tapping it opens the
  Map tab with the same retrace layer. While loading it is a `paperDeep` block; if it fails, it's hidden and the list stays.
- **Why 94?** opens `/found/[id]` scrolled to "Why we think it's yours".

| State | What shows |
|---|---|
| Empty | The static intro "Hi Elif. What's missing? I'll check the board and retrace your day." + chips **Lost my ID**, **Lost my AirPods**, **Where's my bottle?** No trail → "Hi Elif. Load your demo day on the Trail tab first, so I can retrace your steps." |
| Loading (3–8 s) | The user bubble appears at once. LoadingState with `steps` from the real trail: `["Checking the found board…", "Retracing your day: Library study hall, Dining hall, Sports hall…", "Weighing where you left it…"]`. After 12 s: "Taking longer than usual. Still on it…". Chips hidden, Send disabled. |
| Success | `07` §5.3 entrance (bubble, cards, button), then §5.4 bars. Footer caption under the reply: `provider` ("Groq · llama-3.3"). |
| Error | AI bubble "I couldn't reach the server. Check Me → Server address, then try again." + chip **Try again**. |
| AI offline | Cards as normal plus the Keyword match Badge. Caption: "AI is offline, so this is a keyword search." |
| Posting the report | Button `loading`: "Posting your report…". Returns at once (`matching: "queued"`). |
| Report posted | A row `checkmark-circle` (`match.strong`) "Lost report posted at 14:52". New AI bubble: "Posted. I'm watching the board and I'll ping you the moment someone hands in your AirPods." |

**Interactions:** Send or a chip → `POST /assist { message, items, trail, signals, history: last 6 }`. **This is mine** →
`/found/[id]?claim=1`. **Post lost report** → `POST /lost { itemId, analysis: lostDraft, lastSeenAt: <newest signal.at for itemId>,
lastSeenPlaceId, likelyPlaceIds: retrace.map(r => r.placeId) }`. **Clear** empties the chat (no confirm; the server holds no chat).

---

## 3. Map — `app/(tabs)/map.tsx` (new 5th tab)
**Purpose:** see where things get lost, where they're held, and your own trail on the real campus. **Scene 2 aside, Q&A.**
Five tabs fit at 375 pt with icons and labels (the iOS limit is 5), and the map answers "where?" for both the owner and the finder,
so it earns its own tab instead of hiding under Found.
```
┌────────────────────────────────────┐
│ Campus map                [Elif ▾] │  Header
│ PAÜ Kınıklı, last 30 days          │
│ (▤ Heat) (● Lost) (● Found)        │  LayerChips, horizontal scroll
│ (■ Held at desks) (○ My trail)     │
│ ┌────────────────────────────────┐ │
│ │  ░▒▓ heat over Library and     │ │  WebView: /map?layers=…
│ │      Dining hall               │ │
│ │  ■12 Security   ■7 Library desk│ │  desk squares with counts
│ │  ○──○──○──◎  your trail, F2    │ │
│ │                          [+][-]│ │
│ └────────────────────────────────┘ │
│ Library study hall                 │  selected place sheet (bottom)
│ 41 lost, 33 found, 7 held now      │  from Stats.byPlace
│ [ Ask about this place ]           │  SecondaryButton
├────────────────────────────────────┤
│ Trail   Ask   Map   Found   Me     │
└────────────────────────────────────┘
```
**Layout:** Header → LayerChips (`space[3]` below) → the map fills the rest (`flex: 1`, `borderRadius: radius.card`, `borderWidth: 1`,
`borderColor: colors.line`, `overflow: "hidden"`) → a place panel Card when a marker is tapped.
- **Embedding.** Native: `react-native-webview` with `source={{ uri: mapUrl }}`; web: an `<iframe>`. `mapUrl =
  ${apiUrl}/map?embed=1&layers=${[...active].join(",")}&days=30` + `&trail=${encodeURIComponent(JSON.stringify(trail.map(v => ({ placeId: v.placeId, start: v.start }))))}`
  when **My trail** is on. The trail goes into the page URL only; `map.html` draws it client-side and never sends it to `/map/points`.
- **map.html query contract** is `09` §A (`layers`, `days`, `focus`, `trail` JSON, `embed=1`, `compact=1`, `height`). Retrace rings are
  numbered by `focus` order; the percentages stay in the RetraceCard list. The floor stays in the app's TimelineItem and RetraceCard.
- **Messages out.** `map.html` posts `{ type: "place", placeId }` (`window.ReactNativeWebView.postMessage` or `parent.postMessage`) on a marker
  tap; the app shows the place panel. Toggling a chip changes `mapUrl` (keep the WebView mounted, update `source`).
- Layer defaults: **Heat** and **Held at desks** on; **My trail** on when the trail exists. Colours are `07` §2b.

| State | What shows |
|---|---|
| Loading | The map area is `paperDeep` with caption "Loading the campus map…" (no spinner). |
| No layers | The base map plus caption above it "Turn on a layer to see lost and found activity." |
| No trail | The **My trail** chip is disabled with caption "Load your demo day to see your trail." |
| Error | Card "Couldn't load the map. Check Me → Server address." + **Try again**. Chips stay usable. |
| Offline tiles | `map.html` shows place markers on `--paper` with a note "Map tiles are offline. Places are still accurate." |

**Interactions:** place panel **Ask about this place** → `/ask?q=Did anyone find something at {short}?`. Panel numbers come from
`GET /stats` (`byPlace`), fetched once per focus.

---

## 4. Found board — `app/(tabs)/found.tsx`
**Purpose:** the public feed of found items, and the finder's way in. **Scene 3, laptop** (Can starts here).
```
┌────────────────────────────────────┐
│ Found on campus            [Can ▾] │
│ 11 waiting, 3 returned             │
│ Today                              │
│ ┌────────────────────────────────┐ │
│ │ [🪪 ]  Student ID card, PAÜ    │ │
│ │        Found at Dining hall, 13:32 │
│ │        Held at Security · Lost & Found (At desk)  Badge neutral if at_desk
│ └────────────────────────────────┘ │
│   …tumbler, keys, umbrella         │
│ Yesterday                          │
│ │ [🎧 ] AirPods 3rd gen           │ │  the decoy
│ │       Found at Medical Faculty  │ │
│ │ [✏️ ] Casio fx-991ES (Returned) │ │  Badge claimed
│              ({camera} I found something)  FAB
```
**Layout:** Header (counts from the list) → (P2) a hotspots line "Most handed in this month: Library desk, then Security · Lost & Found"
from `GET /stats` → `SectionList` Today / Yesterday / Earlier, newest `createdAt` first → row Card: photo or CategoryEmoji, title (2 lines),
"Found at {short}, {HH:MM}", "Held at {heldAt short}" + Badge "At desk" if `custody === "at_desk"`. `claim_pending` rows show Badge
`tone="secret"` "Claim in review"; `returned` rows show Badge `tone="claimed"` "Returned" instead of the held line.

| State | What shows |
|---|---|
| Empty | EmptyState `icon="file-tray-outline"`. "Nothing handed in yet." / "Found something? Snap it and Backtrack writes the listing." FAB stays. |
| First load | Caption "Loading the board…" (no skeleton). |
| Refresh | Pull-to-refresh, refetch on focus and every 10 s on web. |
| Error | Card "Couldn't load the board. Check Me → Server address." + **Try again**. Keep the last good list. |
| Just posted | The new row is first with Badge `tone="ai"` "Just posted" for this session. |

**Interactions:** row → `/found/[id]`. FAB → `/post`. API `GET /found?status=all` (synthetic history is excluded by the server).

---

## 5. Snap & Post — `app/post.tsx` (modal)
**Purpose:** a finder posts in about 10 s; the AI reads the photo and the phone/EXIF supplies where and when. **Scene 3, laptop (Can).**
```
A — pick            B — AI reading (1–4 s)       C — review and post
┌────────────────┐  ┌────────────────────────┐  ┌──────────────────────────────────┐
│{close} Post a  │  │ [ photo, 4:3 ]         │  │ {close}  Post a found item       │
│ found item     │  │ ○ Backtrack            │  │ [ photo 4:3, 160 tall ]          │
│ Snap it and    │  │ ○──○──○                │  │ ┌ AnalysisPanel ───────────────┐ │
│ Backtrack      │  │ Looking at the photo…  │  │ │ ○ Backtrack read   Groq · 1.4 s│ │
│ writes the     │  └────────────────────────┘  │ │ [White AirPods Pro case      ]│ │  title (editable)
│ listing.       │                              │ │ Category    🎧 Electronics,  │ │
│ [{camera} Take │                              │ │             wireless earbuds │ │
│  a photo]      │                              │ │ Colour      White            │ │
│ [Choose a      │                              │ │ Brand/model Apple, AirPods   │ │
│  photo]        │                              │ │             Pro (2nd gen)    │ │
│ Describe it    │                              │ │ Material    Plastic          │ │
│ instead        │                              │ │ Condition   Good             │ │
└────────────────┘                              │ │ Est. value  High             │ │
                                                │ │ (hinge scratch) (case light) │ │  features
                                                │ │ Visible text (names masked)  │ │
                                                │ │ ("Designed by Apple")        │ │
                                                │ │ AI confidence          91%   │ │
                                                │ └──────────────────────────────┘ │
                                                │ ┌ MetadataPanel: Captured ─────┐ │
                                                │ │ Location  37.7412, 29.1003   │ │
                                                │ │           ± 8 m              │ │
                                                │ │ Altitude  356 m, ± 4 m       │ │
                                                │ │ Floor (estimated)            │ │
                                                │ │ (0) (1) (●2) (3)             │ │  chips, 2 preselected
                                                │ │ Nearest   Library study hall │ │
                                                │ │           24 m away          │ │
                                                │ │ Time      14:12              │ │
                                                │ │ Source    (GPS)              │ │
                                                │ └──────────────────────────────┘ │
                                                │ {lock-closed} Secret detail saved│  07 secret row
                                                │ for verification.                │
                                                │ Found at                         │
                                                │ (●Library study hall) (Library d…│  nearest place first
                                                │ Hand it in at                    │
                                                │ (●Library desk) (Security · Lo…) │  suggestedDropoffPlaceId preselected
                                                │ Earbuds found here are usually   │  Prediction line
                                                │ claimed within 9 h. 71% get back │
                                                │ to their owner.                  │
                                                │ Note for the owner               │
                                                │ [Ask at the Library desk       ] │
                                                │ [ Post found item              ] │
                                                └──────────────────────────────────┘
D — posted: ( {checkmark} ) "Posted" (type.display) / "Matching in the background…" (mini course pulse) → "1 possible owner notified"
            (type.title) / "+1 karma for you, Can" / [ Done ]
```
**Layout:** modal header (`close` labelled "Close", title) → step body in a `ScrollView` (`keyboardShouldPersistTaps="handled"`).
Review order: photo → AnalysisPanel → MetadataPanel → secret row → Found at → Hand it in at → Prediction line → Note → Post.
- **Capture.** On **Take a photo** (native): `expo-location` `getCurrentPositionAsync({ accuracy: High })` in parallel with the camera, giving
  lat/lng/accuracy/altitude/altitudeAccuracy/heading, `source: "device_gps"`, `capturedAt` now. On **Choose a photo**: read EXIF GPS + DateTimeOriginal
  (`exif: true` in ImagePicker) → `source: "exif"`; none → `source: "manual"` with nulls. Send it as `metadata` to `POST /ai/analyze`; the server
  returns the completed `CaptureMetadata` (nearest place, distance, floorEstimate).
- **Urgency.** `analysis.urgency === "high"` puts Badge `tone="lost"` "Urgent" + `urgencyReason` at the top of the AnalysisPanel, e.g.
  "Student ID is needed for the dining hall and library", and the Hand-it-in row preselects the nearest **official desk**.
- **Prediction line** (`type.caption inkMuted`, `analytics-outline` 14 before it) from `prediction`: "{Category plural} found here are usually
  claimed within {expectedHoursToClaim} h. {claimLikelihood}% get back to their owner." e.g. "ID cards found here are usually claimed within
  5 h. 82% get back to their owner." `basis` sits under it as a second caption line. `expectedHoursToClaim === null` drops the first clause.
- **Chips.** Found at: all places, `metadata.nearestPlaceId` first and selected. Hand it in at: `isDropoff` places, official desks first, with
  `analysis.suggestedDropoffPlaceId` selected. Picking one fills an empty note with "Ask at the {short}". Desks show a caption "Staff check
  every claim before release."

| State | What shows |
|---|---|
| A, pick | **Take a photo** (native only), **Choose a photo** (primary on web), **Describe it instead** (multiline field + **Write the listing**, sends `{ text }`). |
| B, AI reading | Photo + LoadingState `["Looking at the photo…", "Reading any text on it…", "Choosing a secret detail for the owner…"]`. Close cancels. |
| C, review | Fields enter with `07` §5.3. Every value is editable (tap a row → inline input/chips). Show **that** a secret exists, never what. No secret → no secret row. Post is disabled while the title is empty. |
| Location denied | MetadataPanel rows read "Not available" and caption "Location is off. Pick where you found it below." Found-at has no preselection; Post is disabled until one is picked. |
| Low confidence (< 60) | AnalysisPanel caption "Check the details before posting." Nothing is blocked. |
| Posting (< 1 s) | PrimaryButton `loading` "Posting…". The server replies at once (`matching: "queued"`). |
| D, posted | `07` §5.5 check + "Posted", then "Matching in the background…" with the LoadingState rings. Poll `GET /matches?foundId=` every 2 s for ~10 s: matches with status `notified` → "{n} possible owner notified" (`type.title`, pluralised). None after 10 s → "No owner yet. Backtrack keeps matching as reports come in." **Done** → back (allowed at any point). |
| Analyze failed | Go to C with empty AnalysisPanel fields and "Couldn't read the photo. Fill in the details yourself." MetadataPanel still shows. Posting works. |
| Post failed | "Couldn't post. Check your connection and try again." The button is enabled again. |

**Interactions:** `POST /ai/analyze { imageBase64, mediaType, metadata }` → keep the **full** `ItemAnalysis` (secret fields included),
`metadata`, `prediction`, `provider`, `ms` in state → `POST /found { analysis, metadata (floorEstimate = chip), imageBase64, mediaType,
foundPlaceId, foundAt: metadata.capturedAt, heldAtPlaceId, heldNote }`.

---

## 6. Found post detail + match + claim — `app/found/[id].tsx`
**Purpose:** see the item, see why it's probably yours, claim it, and get a pickup code. **Closes scenes 1 and 3.**
```
┌────────────────────────────────────┐   ┌────────────────────────────────────┐
│ {chevron-back} Found item          │   │ Prove it's yours                   │  claim Card
│ [ photo 4:3 ]                      │   │ Describe something only the owner  │
│ White AirPods Pro case             │   │ would know.                        │
│ (Waiting for owner)                │   │ [a small K sticker inside the lid] │
│ White Apple AirPods Pro case with  │   │ [ Send my claim ]                  │
│ both earbuds.                      │   ├────────────────────────────────────┤
│ (hinge scratch) (case light)       │   │ ((88))  AI verified                │  ProbabilityRing, strong tone
│ ┌────────────────────────────────┐ │   │ Waiting for the Lost & Found desk  │  type.heading
│ │ ((93))  Strong match           │ │   │ Your answer matches the detail in  │  claim.ai.reason
│ │ Why we think it's yours        │ │   │ the finder's photo.                │
│ │ Visual     ██████████████ 96   │ │   │ The desk checks every claim and    │  caption
│ │ Same case, same hinge scratch  │ │   │ makes the final decision. You'll   │
│ │ Attributes ██████████████ 100  │ │   │ get a pickup code here.            │
│ │ Electronics, white, Apple      │ │   ├────────────────────────────────────┤
│ │ Location   ██████████████ 100  │ │   │ ( {checkmark} ) Approved           │  07 §5.5
│ │ Where your AirPods last        │ │   │ Approved by Ayşe, 14:31            │
│ │ connected                      │ │   │ Pickup code                        │
│ │ Time       █████████████░  83  │ │   │ ┌──┐┌──┐┌──┐┌──┐                   │  PickupCode
│ │ Found 1 h 14 min after you left│ │   │ │4 ││8 ││2 ││1 │                   │
│ │ Weights: visual 50, location 20│ │   │ └──┘└──┘└──┘└──┘                   │
│ └────────────────────────────────┘ │   │ at Library desk                    │
│ Found                              │   │ Show this code and your student ID.│
│ Library study hall, floor 2, 14:12 │   │ [ Done ]                           │
│ By Can, 12 karma                   │   └────────────────────────────────────┘
│ Held at                            │
│ Library desk  (At desk)            │
│ Ask at the Library desk            │
│ [ This is mine                   ] │
└────────────────────────────────────┘
```
**Layout:** Stack header ("Back") → 4:3 photo or CategoryEmoji 96 → title `type.title` → status Badge → `publicDescription` → `features`
(neutral Badges) → **match block** (only for the owner, when `GET /matches?foundId=` returns a match on one of the user's lost reports):
a `Card tone="ai"` with ProbabilityRing (`probability`) beside the tone label, then BreakdownBars (`breakdown`) and `reason` → "Found"
(place, floor from `metadata.floorEstimate`, time, finder + karma) → "Held at" (`heldAtPlaceId`, custody Badge, `heldNote`) → action area.
**This is mine** expands in place into the claim Card, scrolls it into view and focuses the input.

**Claim states** (`Claim.status` + `ai`; poll `GET /claims` every 4 s while pending, and react to `claim_update` notifications):

| State | What shows |
|---|---|
| Open, `hasSecret` | **This is mine** → claim Card "Prove it's yours" (the real question stays on the server). |
| Open, no secret | **This is mine** sends `answer: ""` straight away. |
| AI judging (1–3 s) | Button `loading` "Checking your answer…"; input read-only (a button wait, so no LoadingState). |
| `pending_staff`, AI approve | ProbabilityRing `ai.confidence` (strong tone) + "AI verified (88%). Waiting for the Lost & Found desk." + `ai.reason` + caption "The desk checks every claim and makes the final decision. You'll get a pickup code here." Badge `tone="secret"` "In review". |
| `pending_staff`, AI unsure/reject | Ring in possible/danger tone + "The AI isn't sure. The desk will decide." / "The AI doesn't think this matches. The desk will still review it." The claim is not blocked. |
| `approved` | `07` §5.5 check + "Approved" + "Approved by {staff.by name}, {HH:MM}" (or "Approved by the finder's answer check" when custody `with_finder`) + PickupCode `pickupCode` "at {heldAt short}" + "Show this code and your student ID." Success haptic. If staff overrode an AI reject: caption "The desk approved this after checking in person." |
| `rejected` | §5.5 rejected layout + "Not approved" + `staff.note` (or `ai.reason` for a with-finder item) + "Ask at {heldAt short} if you think this is wrong." No retry button for staff rejections; AI-only rejections may **Try another detail**. |
| Returned | Badge "Returned". "This item is back with its owner." No button. |
| You're the finder | No claim button. "You handed this in. Thanks, Can." |
| Not found | EmptyState "This post isn't available." / "It may have been cleared by a demo reset." / **Back to the board**. |

**Interactions:** `GET /found/:id` + `GET /matches?foundId=` on mount. `?claim=1` opens the claim Card. **Send my claim** → `POST /claims
{ foundId, answer }` (trimmed, disabled while empty). **Done** → back.

---

## 7. Me / Settings — `app/(tabs)/me.tsx`
**Purpose:** switch users, point at the server, reset between rehearsals.
```
│ Me                                 │
│ [ ● Elif   |  Can   ]              │  segmented control (students only)
│ Owner in this demo, 4 karma        │
│ My items                           │  Card list: AirPods Pro (Secret), Student ID (Secret), bottle, charger
│ My lost reports                    │
│ │ White AirPods Pro case (Watching)│  Badge ai; matched = possible tone; returned = claimed
│ My claims                          │
│ │ White AirPods Pro case (In review)│  Badge secret; approved shows the code inline
│ Demo settings                      │
│ [http://192.168.43.12:4000] [Test] │
│ {checkmark-circle} Connected, AI on: Groq, OpenRouter │
│ Location debug                     │  Card, values type.time
│ 37.7412, 29.1003, ± 8 m            │  live watchPositionAsync
│ Altitude 356 m, ± 4 m              │
│ Nearest Library study hall, 24 m   │
│ Floor estimate 2                   │
│ [ Open admin dashboard ]           │  web only, opens ${apiUrl}/admin
│ [ Reset demo ]                     │  SecondaryButton, label colors.danger
```
- **Location debug** (for checking building coordinates before the demo): `expo-location` `watchPositionAsync` while Me is focused, showing
  lat/lng, accuracy, altitude ± accuracy, nearest place + distance and the floor estimate (computed client-side with the `02` rule: 3.5 m per
  floor above `groundAltitudeM`). Permission off → "Location is off. Allow it in your phone's settings to see live values." Web → browser
  geolocation; no altitude reads "Altitude not available in this browser".
- **Open admin dashboard** (web only, SecondaryButton, `open-outline` icon): `window.open(apiUrl + "/admin", "_blank")`.
- The switch sets `settings.userId`. Captions: Elif "Owner in this demo", Can "Finder in this demo". Ayşe and Murat aren't here: caption
  "Staff use the dashboard at /admin."
- **Test** → `GET /health` → "Connected, AI on: {provider ids with ok}" / "Connected, AI off (keyword mode)" / `close-circle` "Can't reach this
  address. Same hotspot? Port 4000?".
- **Reset demo** confirms ("Reset the demo? This clears the trail, chat and items on this device and reloads the board.") — `window.confirm`
  on web → `POST /dev/reset` → clear AsyncStorage (keep `apiUrl`, `userId`) → `/`.

---

## 8. NotificationBanner (global) — in `app/_layout.tsx` above the Stack
**Purpose:** the "phone buzzes" moment. **The scene 3 climax.**
```
│ ┌────────────────────────────────┐ │  ink banner, shadow.banner
│ │ ( {locate} )  93% match for    │ │  title bodyStrong onInk
│ │               your AirPods     │ │
│ │               Found in Library │ │  body caption onInkMuted
│ │               study hall, held │ │
│ │               at Library desk  │ │
│ │                         {chev} │ │
│ └────────────────────────────────┘ │
```
- `GET /notifications?since=<lastCheck>` every 4 s; errors silent. New unread → `07` §5.1 + `Vibration.vibrate(200)` (native).
  **`match` and `claim_update` banners stay until tapped**; other kinds keep the 6 s hold. Show the newest if several queue.
- Server `title`/`body` verbatim. Tap → `POST /notifications/:id/read` → `match`: `/found/{foundId}?claim=1`; `claim_update`: `/found/{foundId}`
  (shows the approved/rejected state); `item_returned`: Can's web view "Elif picked up the AirPods you found. +5 karma".
- `claim_update` example: "Your claim was approved" / "Pickup code 4821 at Library desk."

---

## 9. Admin dashboard (web, `/admin`) — `server/public/admin.html`
**Purpose:** the lost-and-found desk's work queue and the campus picture, on a projector. **Scene 3 (Ayşe approves) and scene 4.**
Static HTML, vanilla JS, Chart.js + Leaflet + leaflet.heat from a CDN (pinned versions), tokens from `07` §2b, data and refresh rates from `09` §B. Target 1280–1920 px wide,
12-column grid, `max-width: 1760px`, gutters `var(--s6)`. Every request sends `x-user-id` from the role switch.
```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Backtrack  Lost & Found desk, PAÜ Kınıklı        Last 60 days ▾     [● Ayşe, staff | Murat, admin]      │
├──────────┬──────────┬──────────┬──────────┬──────────┬──────────┬───────────────────────────────────────┤
│ Lost     │ Found    │ Returned │ Recovery │ Median   │ Held now │ ○ AI auto-match                       │  StatTile ×7
│ 412      │ 356      │ 241      │ 58 %     │ 6.5 h    │ 37       │ 64 %                                  │
├──────────┴──────────┴──────────┴──────────┼──────────┴──────────┴───────────────────────────────────────┤
│ Claims queue (2 waiting)                  │ Campus map            (Heat) (Held at desks) (Lost) (Found) │
│ ┌───────────────────────────────────────┐ │ ┌───────────────────────────────────────────────────────┐ │
│ │ Elif Y.  White AirPods Pro case       │ │ │   heat over Library + Dining hall                     │ │
│ │ "a small K sticker inside the lid"    │ │ │   ■37 Security · Lost & Found  ■9 Library desk         │ │
│ │ ○ AI: approve, 88%. Matches the       │ │ │   ■4 Rectorate                                        │ │
│ │ sticker in the finder's photo.        │ │ └───────────────────────────────────────────────────────┘ │
│ │ Held at Library desk, 14:12           │ ├───────────────────────────┬───────────────────────────────┤
│ │ [ Approve and issue code ] [ Reject ] │ │ Most-lost categories      │ Time to return (median h)     │
│ └───────────────────────────────────────┘ │ ID card    ██████████ 96  │ ID card    ██ 4.8             │
│ Your decision is final and overrides the  │ Electronics ███████ 71    │ Keys       ███ 7.2            │
│ AI verdict.                               │ Bottle     ████ 44 …      │ Electronics ████ 11.5 …        │
├───────────────────────────────────────────┼───────────────────────────┴───────────────────────────────┤
│ ○ AI insights                 Groq · 2.1 s│ Lost by hour of day                                       │
│ • 31% of ID cards are lost 12:00–14:00 at │ 0 ░ 1 ░ … 8 ▒ … 12 ▓ 13 █ 14 ▓ … 23 ░   (24 cells, counts)  │
│   the Dining hall. Put a sign at the till.│ Lost by weekday   Mon ▒ Tue ▓ Wed ▓ Thu ▒ Fri ▒ Sat ░ Sun ░ │
│ • Library desk holds 9 items, 4 > 7 days. ├───────────────────────────────────────────────────────────┤
│ • Electronics take 11.5 h to return …     │ 30-day trend   — lost  — found  — returned                │
├───────────────────────────────────────────┤ (line chart)                                              │
│ ○ Match engine (live)                     ├─────────────────────────────┬─────────────────────────────┤
│ 14:12:08 Scored f_481 against 7 lost      │ Places                      │ Aging (> 7 days)            │
│   reports in 1.8 s, best 93% → notified   │ Place       Lost Found Held │ Grey hoodie   Security, 12 d│
│   Elif                                    │ Library ha… 41   33    0    │ Umbrella      Library d., 9 d│
│ 14:11:00 Sweep: 12 open reports, 0 new    │ Security …  6    58    37   │ …                           │
├───────────────────────────────────────────┴─────────────────────────────┴─────────────────────────────┤
│ AI providers (BYOK)  admin only                                                                       │
│ 1 ↑↓ OpenRouter  sk-or-…a1b2  vision: gpt-4o-mini  text: llama-3.3-70b  (On)  [Test] 1.2 s ok         │
│ 2 ↑↓ Groq        gsk_…9f3c   vision: llama-4-scout text: llama-3.3-70b  (On)  [Test] 0.4 s ok         │
│ 3 ↑↓ Google      AIza…77d0   vision: gemini-2.0-flash                     (On)  [Test]                │
│ 4 ↑↓ OpenAI  ·  5 ↑↓ Custom base URL      [+ Add provider]   [ Test all ]   [ Save order ]           │
└───────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
**Panels: layout and microcopy** (data sources, refresh rates and build order are in **`09` §B**; this list doesn't repeat them)
- **Top bar.** Title "Lost & Found desk" (34/38), caption "PAÜ Kınıklı", range select (7, 30 or 60 days), role switch as two segments
  "Ayşe, staff at Security · Lost & Found" / "Murat, admin". Only Murat sees the **AI providers** panel; for Ayşe the slot shows the caption
  "Provider settings are for admins."
- **KPI row.** 7 StatTiles in one row at ≥ 1440 px (a 4 + 3 wrap below that): "Lost", "Found", "Returned", "Recovery rate" (%), "Median time
  to return" (h), "Held at desks now", "AI auto-match share" (%, `tone="ai"`). Show deltas only if they're cheap to compute.
- **Claims queue** (left column, top, so it's the first thing Ayşe sees). Panel title "Claims queue ({n} waiting)". One card per claim:
  item thumb + title, claimant name, their answer in quotes, the **secret detail** (`lock-closed`, `--secret-ink`; staff eyes only), the AI
  line (hollow accent ring + "AI: approve, 88%." + `ai.reason`, provider in caption), held-at place + time. Buttons **Approve and issue
  code** (primary, `--ink`) and **Reject** (secondary). Reject opens an inline required field "Reason the student will see". If the decision
  goes against the AI, the card asks inline first: "You're overriding the AI (reject → approve). Continue?" After approval the card reads
  "Approved. Code 4821 sent to Elif." for 4 s, then leaves. A pinned line above the list: "Staff decisions override the AI."
- **Campus map** (right column, top): the `map.html` iframe (`09` §A) with LayerChips Heat / Held at desks / Lost / Found above it. Desk
  squares carry the accumulated held counts.
- **Charts.** A one-line text summary above each chart ("Most lost: ID cards, 96 in 60 days"). Most-lost categories and time to return as
  horizontal bars side by side; "When things get lost" as the 24-cell hour strip (counts printed in the cells, 0–23 under it) with the
  weekday row beneath; the 30-day trend as 3 lines with a legend "Lost, Found, Returned". Time to return with no data reads "Not enough data".
- **Places table** sorted by Held now; numbers right-aligned in tabular display figures; a row click focuses the map.
- **Aging items** "{title}", "{place short}", "{days} days", oldest first, caption "Unclaimed after 30 days → donation per campus policy".
- **Recent found posts**: a 5-row list (thumb, title, place, time); the live post from scene 3 lands on top with Badge "Just posted".
- **AI insights**: 3–5 bullets with hollow accent rings (not dots), caption "Generated by Groq · 1.6 s", text button **Refresh insights**.
  Fallback provider → "AI offline. These are rule-based highlights."
- **Match engine (live)**: newest on top, max 50 lines, 14/20 body (not monospace), time in display tabular figures, each line starting
  with its kind word: Scored, Notified, Sweep, Claim judged, Staff decision, Provider fallback (fallback lines in `--lost-ink`). New lines slide
  in 8 px over 200 ms (reduced motion: they just appear). A **Pause** toggle freezes the feed while the presenter talks.
- **AI providers (BYOK)**, admin only, full-width bottom row: one row per provider: position number, ↑/↓ buttons, name, masked key as served
  (`sk-…a1b2`; typing in **Replace key** swaps it), base URL (custom only), vision and text model fields, an On/Off toggle, **Test** → "0.4 s
  ok" (`--strong-ink`) or "Failed: 401 key rejected" (`--danger`). **Test all**, **Save order**. Caption: "Keys stay on this server. Order =
  fallback priority. If every provider fails, Backtrack uses rule-based matching."

| State | What shows |
|---|---|
| Loading | Each panel shows its title and a caption "Loading…" in place of content (no skeletons, no spinners). |
| Server down | A small pill in the top bar "Reconnecting…" (`--lost-soft` / `--lost-ink`). Last good data stays; the page never blanks. |
| Empty queue | "No claims waiting. New claims appear here within 4 s." |
| Wrong role | A student id in `x-user-id` → "This dashboard is for desk staff. Pick Ayşe or Murat above." |
| Decision failed | Inline under the buttons: "Couldn't save the decision. Try again." Buttons re-enabled. |
| Provider test running | The button reads "Testing…" and is disabled; results appear per row. |

**Projector rules:** body ≥ 16 px, KPI 44 px, no panel needs scrolling at 1440×900 except the engine feed and tables (internal scroll).
At < 1440 px the grid stacks to 2 columns (queue + map first); at 1920 it stays 3 columns with wider charts.

---

## 10. Navigation map (expo-router)
```
app/_layout.tsx          Root Stack (headerShown false, contentStyle paper). AppProvider (settings, places, users, current user),
                         WebFrame, NotificationPoller + NotificationBanner.
                         Screens: (tabs), post {presentation:'modal'}, found/[id] {headerShown:true, title:'Found item'}
app/(tabs)/_layout.tsx   Tabs (Ionicons): footsteps-outline, chatbubble-ellipses-outline, map-outline, file-tray-full-outline, person-circle-outline
  index.tsx  "Trail" /    ask.tsx "Ask" /ask?q=    map.tsx "Map" /map?focus=    found.tsx "Found" /found    me.tsx "Me" /me
app/post.tsx             /post                ← Found FAB. Done / Close → back
app/found/[id].tsx       /found/:id?claim=1   ← board row, MatchCard, banner
server: /map (map.html, embedded)   /admin (admin.html, laptop)
```
Scene 1: Trail → Ask **Lost my ID** → MatchCard 94 → `/found/f_id_card`. Scene 2: Ask **Lost my AirPods** → retrace → Post lost report.
Scene 3: Can `/found` → FAB → `/post` → Done. Elif banner 93% → `/found/<id>?claim=1` → claim → In review. Ayşe `/admin` approves → Elif
banner "approved" → PickupCode 4821. Scene 4: Murat on `/admin`.

## 11. Web layout (the laptop "finder" view)
- `WebFrame` (web only): outer View `flex: 1, alignItems: 'center', backgroundColor: colors.paperDeep` around an inner column `maxWidth: 480,
  flex: 1, backgroundColor: colors.paper` with `line` side borders at ≥ 520 wide. Stack, tabs and modal live inside the column.
- At ≥ 900 px: one caption line above the column, "Backtrack, the AI that remembers where you left it", and right "Signed in as Can, finder".
- Before going on stage: browser zoom 125–150 %, open `/found`, AirPods photo (with EXIF GPS from the Library study hall) on the Desktop.
  `/admin` in a second window at 100 % zoom.
- `Vibration`, `expo-notifications`, `expo-haptics`, `expo-location` are guarded with `Platform.OS !== 'web'` (web uses EXIF or manual).

## 12. Demo polish (in priority order, 5–10 min each)
1. **The analysis lands.** AnalysisPanel rows enter with `07` §5.3, the "Groq · 1.4 s" tag is visible, and the ID scene shows "Urgent".
2. **The breakdown explains the number.** ProbabilityRing counts to 93 and the four BreakdownBars fill (§5.4) on the match detail.
3. **One tap from buzz to claim.** The 93% banner stays up; tapping it opens the claim Card with the input focused.
4. **Staff over AI, visibly.** "AI verified (88%). Waiting for the Lost & Found desk" turns into PickupCode 4821 within 4 s of Ayşe's
   click, and the engine feed logs "Staff decision: Ayşe approved".
5. **Heat over the Library and Dining hall** on the Map tab and the dashboard, with desk counts.
6. **The engine feed scrolls live** in scene 3 ("Scored … best 93% → notified Elif"). 7. **The retrace mini map** shows three ranked
   rings on the real campus. 8. **The wait tells a story** (Elif's real places; "Last seen" on the 12:52 chip). 9. **AI insights** name real
   places and hours. 10. **The loop closes:** Can's web view gets "+5 karma" after the pickup.

## 13. Cut list (drop from the top when time runs out)
1. The AI providers panel UI (keep `.env` keys; the chain still works).
2. The weekday chart.
3. The aging list.
4. The mini map in Ask (the RetraceCard list is enough).
5. The time-to-return chart. 6. The places table (desk counts on the map carry it). 7. The live engine feed (show the last 5 events
   statically). 8. The 30-day trend. 9. Map layers Lost, Found, My trail (keep Heat + Held). 10. Editable floor chips (show text).
   11. Local push, haptics, the ring count-up. 12. Today/Yesterday sections, the hotspots line, the web caption, **Clear**.

**Never cut:** Snap & Post with the AnalysisPanel and MetadataPanel, the match breakdown (ProbabilityRing + BreakdownBars), the map heat layer,
the claim flow with staff approval and the PickupCode, the dashboard KPI row + most-lost category chart, the AI insights card, the claims
queue, QuickReplyChips, RetraceCard, Post lost report, the banner poller, Reset demo and the Server address field.
