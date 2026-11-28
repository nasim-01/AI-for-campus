# 04 — Student app build (`app/`, Expo: phone + web)

The contract is `02`. Visuals, components and tokens are in `07`. Screens, states and microcopy are in `08`, and they win over the rough notes here.
Targets: every screen renders with seed data by **13:40**, fully wired by **14:15**.

## Step 0 — scaffold
```bash
npx create-expo-app@latest app        # default template: expo-router + tabs + TypeScript
cd app
npx expo install expo-image-picker expo-location expo-notifications expo-haptics \
  @react-native-async-storage/async-storage react-native-webview expo-font
npx expo install @expo-google-fonts/barlow-condensed @expo-google-fonts/atkinson-hyperlegible
npx expo start         # phone: scan with Expo Go (same hotspot as the laptop)
npx expo start --web   # the same app in the browser (Can, the finder, on the laptop)
```
- `app.json`: `"userInterfaceStyle": "light"`. Add the camera and location permission strings for iOS (`NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`).
- `app/.env`: `EXPO_PUBLIC_API_URL=http://<laptop-LAN-ip>:4000`. It's also editable at runtime in Me → Settings (AsyncStorage), because the hotspot IP changes.
- If the phone can't load the bundle, use `npx expo start --tunnel`.

## Step 1 — plumbing
- `src/types.ts` (copy from `02`), `src/theme.ts` (copy from `07`).
- `src/api.ts`: `api<T>(path, init?)` sets the base URL, JSON headers and `x-user-id`, and throws with the server's `error`. One typed function per endpoint. `imgUrl(p)` = base + p. `mapUrl(params)` = base + `/map?` + params.
- `src/storage.ts`: `settings {apiUrl, userId, trackingOn}`, `items`, `trail`, `signals`.
- `src/places.ts`: fetch and cache `/places`. `placeShort(id)`, `nearestPlace(lat, lng)`.
- `AppContext`: settings, places, the current user, `refreshKey`.
- `src/MapView.tsx`: on native, `<WebView source={{ uri: mapUrl(params) }} />`. On web, `<iframe src=... style={{border:0,width:'100%',height}} />` (choose with `Platform.OS`).

## Step 2 — screens (tabs: Trail · Ask · Map · Found · Me)
| Screen | File | Must show (detail in `08`) |
|---|---|---|
| **Trail** | `app/(tabs)/index.tsx` | Today's visits as a timeline with floor + signal chips. "Load demo day" if empty (`GET /demo/personal/:userId` → local storage). A "Stored only on this phone" caption. An "I lost something" button → Ask. |
| **Ask Backtrack** | `app/(tabs)/ask.tsx` | Chat. Quick-reply chips ("Lost my student ID", "Lost my AirPods", "Where's my bottle?"). `POST /assist` with `{message, items, trail, signals, history}`. Renders **MatchCards** (probability ring + 4 breakdown bars + held-at), a **RetraceCard** (ranked places + floor + reasons + a **mini map** `MapView layers=retrace,trail focus=<placeIds>`), and a **Post lost report** button → `POST /lost` with `lostDraft`, `itemId`, `lastSeenAt/PlaceId` (latest signal), `likelyPlaceIds`. Shows the `provider` in small text ("answered by groq · 2.1 s"). |
| **Map** | `app/(tabs)/map.tsx` | Full-screen `MapView` with LayerChips: Heat · Lost · Found · Held at desks · My trail. Changing a chip reloads the URL with new `layers`. A legend underneath. |
| **Found board** | `app/(tabs)/found.tsx` | `GET /found` cards: photo/category emoji, title, found at + time, held at, urgency badge, status badge. A FAB "I found something" → Snap & Post. |
| **Snap & Post** | `app/post.tsx` (modal) | 1) Take/choose a photo. 2) **Capture metadata** at the same moment: `Location.getCurrentPositionAsync({accuracy: High})` → lat, lng, accuracy, **altitude, altitudeAccuracy**, heading. If the photo came from the library with EXIF GPS (`exif: true`), use it and set `source: "exif"`. 3) `POST /ai/analyze` → show the **AnalysisPanel** (every ItemAnalysis field except the secret's content; show only "Secret detail saved for verification"), the **MetadataPanel** (coordinates ± accuracy, altitude ± accuracy, estimated floor chips, nearest place + distance, source, time) and the **Prediction** line. 4) Editable fields. Found-at chips (nearest preselected). Held-at chips (official desks first, `suggestedDropoffPlaceId` preselected) + note. 5) `POST /found` → a "Posted · matching in the background…" screen that polls `GET /matches?foundId=` for 10 s and shows "1 possible owner notified" when one appears. |
| **Found detail + Claim** | `app/found/[id].tsx` | Photo, analysis, metadata, held at + note, prediction. "This is mine" → an answer box (a generic prompt; the real question stays secret) → `POST /claims` → state view: AI judging → **AI verdict + confidence + reason** → `pending_staff` ("Waiting for the Lost & Found desk. Staff have the final say") → approved (**PickupCode** big + place) or rejected (reason). Poll `GET /claims` every 4 s while pending. `?claim=1` opens the box directly. |
| **Me** | `app/(tabs)/me.tsx` | My items (+ Add item: photo or text → `/ai/analyze` → save locally). My lost reports with status + best match. Karma. **Settings:** user switcher, API URL + Test, Reset demo (`POST /dev/reset` + clear local; on web use `window.confirm`, not `Alert`), Track my location toggle, **Location debug** (live lat/lng/altitude/accuracy, used to calibrate `groundAltitudeM`), and a link "Open admin dashboard" (web only, opens `/admin`). |

## Step 3 — notifications
- `NotificationPoller` in the root `_layout.tsx`: `GET /notifications?since=` every **4 s**.
- New → the **NotificationBanner** (stays until tapped) + `Haptics.notificationAsync(Success)` (phone). Tap → mark read → `match` → `/found/<id>?claim=1`, `claim_update` → `/found/<id>`.
- Optional: an `expo-notifications` local notification (`trigger: null`) on the phone. Skip it on web.

## Step 4 — real location trail (optional, after everything above works)
When tracking is on: `Location.watchPositionAsync({ accuracy: Balanced, timeInterval: 60000, distanceInterval: 25 })` → `nearestPlace` → extend the last visit or append a new one, and store `floor` from altitude if the place has `groundAltitudeM`. Foreground only. Stored only on the device.

## Done checklist (on the REAL phone over the hotspot)
- [ ] Settings → Test is green. Load demo day shows Elif's trail with floors.
- [ ] Scene 1: "Lost my student ID" → 94%-style match card with breakdown bars → claim → AI verdict → waiting for desk
- [ ] Scene 2: "Lost my AirPods" → retrace card with the mini map → Post lost report
- [ ] Scene 3: on the laptop (web, as Can), Snap & Post shows the full analysis + metadata + prediction → post → the phone shows the banner within ~5 s → claim → pending → (staff approve on /admin) → pickup code appears on the phone
- [ ] Map tab: heat, lost, found and held layers all render on the phone and the web
- [ ] Reset demo works
