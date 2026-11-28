# 07 — Design system: Backtrack

> Overrides the "Look and feel" section in `04`. Every value here is React Native-safe (no CSS-only features).
> Light mode only: set `"userInterfaceStyle": "light"` in `app.json` and use `<StatusBar style="dark" />`.
> Don't use the template's `ThemedText`, `ThemedView` or `useColorScheme`. Delete them.

## 1. Direction: "The Orienteer"

Backtrack looks like an **orienteering map**: pale map-paper ground, deep forest-ink text, and a single **magenta
course overprint** that marks the route you walked and everything the AI says. On a real orienteering map, every
colour carries a meaning, and the app works the same way. Green is a strong match, open-land yellow is a possible
match, water blue is the secret check and the staff review, contour brown means returned, burnt orange marks a lost
report, building black marks an official desk holding items, and magenta is the trail plus the AI that reads it.
The signature shape is the **control circle**: a hollow magenta ring. It marks each stop on the trail, each rank in
a retrace and the AI's speaker mark, and a coloured ring holds each match score. The personality is calm and precise,
like a friend who can read a map when you're panicking. Use condensed cartographic labels for places, times and
scores, and a hyperlegible body face for everything a stressed person has to read.

## Token summary (other docs reference these names)

| Group | Tokens |
|---|---|
| Ground | `colors.paper` (screen bg), `colors.surface` (cards), `colors.paperDeep` (inputs, emoji tiles, bar tracks), `colors.line` (hairlines) |
| Ink | `colors.ink` (text, primary button), `colors.inkMuted` (secondary text, placeholders), `colors.inkFaint` (icons/dividers only, never text), `colors.onInk`, `colors.onInkMuted` |
| AI / trail | `colors.accent` = `colors.ai` (magenta overprint), `colors.accentSoft`, `colors.accentInk`, `colors.trailLine` |
| Match | `colors.match.strong`, `.strongSoft`, `.strongInk`, `.strongOnInk`, `colors.match.possible`, `.possibleSoft`, `.possibleInk` |
| Status | `colors.claimed`/`claimedSoft`/`claimedInk` (returned), `colors.secret`/`secretSoft`/`secretInk` (secret + staff review), `colors.lost`/`lostSoft`/`lostInk` (lost reports, urgency), `colors.danger`/`dangerSoft` (errors only) |
| Map | `colors.desk` (held-at-desk markers = ink), `heatStops` (lost-frequency gradient) |
| Space | `space[0..10]` = 0 4 8 12 16 20 24 32 40 56 72 |
| Radius | `radius.xs` 6, `radius.sm` 10, `radius.md` 14 (buttons, photos), `radius.card` 20, `radius.sheet` 28, `radius.pill` |
| Shadow | `shadow.none` (cards), `shadow.float` (FAB, sheets), `shadow.banner` |
| Type | `type.display`, `type.title`, `type.heading`, `type.time`, `type.score`, `type.body`, `type.bodyStrong`, `type.label`, `type.caption`, `type.micro`, `type.code` |
| Other | `size.touch` 44, `size.button` 52, `size.probRing` 88, `size.codeDigit` 64, `size.miniMap` 180, `z.*`, `motion.*`, `categoryEmoji`, `categoryLabel`, `matchTone(score)` |

## 2. `src/theme.ts` (paste as is)

```ts
import { Platform, type TextStyle } from "react-native";
import type { Category } from "./types";

// Orienteering-map palette. Every colour has one meaning; don't add new ones inline.
export const colors = {
  paper: "#F4F6F1",       // map paper: screen background
  surface: "#FFFFFF",     // cards, AI bubbles, inputs on cards
  paperDeep: "#E7ECE4",   // inputs, emoji tiles, probability-bar tracks, signal chips (neutral)
  line: "#D5DDD3",        // 1px hairlines and card borders
  ink: "#1F2D28",         // body text, primary button, user bubble, banner
  inkMuted: "#55656C",    // secondary text and placeholders (5.3:1 on paper)
  inkFaint: "#8A968F",    // icons, disabled borders. NEVER for text
  onInk: "#FFFFFF",       // text on ink
  onInkMuted: "#C5D0CA",  // secondary text on ink

  accent: "#B4236E",      // magenta course overprint: trail rings, AI mark, retrace bars, focus
  ai: "#B4236E",          // alias of accent, so code can say "this is the AI"
  accentSoft: "#F8E3EE",  // AI-tinted backgrounds, signal chips
  accentInk: "#8C1553",   // magenta text on accentSoft or white
  trailLine: "#E2A9C6",   // the line between trail stops

  match: {
    strong: "#1E7F4F", strongSoft: "#DDF1E4", strongInk: "#125C38", strongOnInk: "#7FD6A4", // score >= 80
    possible: "#C99A06", possibleSoft: "#FCEFC2", possibleInk: "#6B4A00",                   // 50–79
  },
  claimed: "#8A5A2B", claimedSoft: "#F1E6D8", claimedInk: "#6B431D",  // contour brown: returned/claimed
  secret: "#1D6FA5", secretSoft: "#DCEBF6", secretInk: "#134F78",     // water blue: secret detail + verification
  lost: "#C4501A", lostSoft: "#FBE6DA", lostInk: "#86330E",          // burnt orange: lost reports, urgency badge, heat peak
  desk: "#1F2D28",                                                     // building black (= ink): official desks holding items
  danger: "#B3261E", dangerSoft: "#FBE4E2",                            // errors and "Rejected" only
} as const;

// Lost-frequency heat (leaflet.heat gradient + the admin hour strip): open land → rough → lost → overprint.
export const heatStops = { 0.2: "#FCEFC2", 0.45: "#C99A06", 0.7: "#C4501A", 1.0: "#8C1553" } as const;

export const space = [0, 4, 8, 12, 16, 20, 24, 32, 40, 56, 72] as const; // space[4] = 16 = screen gutter

export const radius = { xs: 6, sm: 10, md: 14, card: 20, sheet: 28, pill: 999 } as const;

export const size = { touch: 44, button: 52, ring: 14, ringLatest: 20, rank: 28, scoreRing: 52, probRing: 88, thumb: 64, codeDigit: 64, miniMap: 180, maxContent: 560 } as const;

export const shadow = {
  none: {},
  float: { shadowColor: colors.ink, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  banner: { shadowColor: colors.ink, shadowOpacity: 0.24, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
} as const;

// Weight lives in the family name. Never set fontWeight on these (Android drops custom fonts when you do).
const web = Platform.OS === "web";
const stack = (name: string, fallback: string) => (web ? `${name}, ${fallback}` : name);
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const fonts = {
  display: stack("BarlowCondensed_700Bold", `"Arial Narrow", ${SANS}`),       // 700
  displayMedium: stack("BarlowCondensed_600SemiBold", `"Arial Narrow", ${SANS}`), // 600
  body: stack("AtkinsonHyperlegible_400Regular", SANS),                        // 400
  bodyBold: stack("AtkinsonHyperlegible_700Bold", SANS),                       // 700
} as const;

export const type = {
  display:    { fontFamily: fonts.display,       fontSize: 40, lineHeight: 44, letterSpacing: -0.2 }, // "Verified", empty-state hero
  title:      { fontFamily: fonts.display,       fontSize: 30, lineHeight: 34 },  // screen titles
  heading:    { fontFamily: fonts.displayMedium, fontSize: 21, lineHeight: 26 },  // card titles, place names
  time:       { fontFamily: fonts.displayMedium, fontSize: 18, lineHeight: 22, fontVariant: ["tabular-nums"] }, // 12:52, 72%
  score:      { fontFamily: fonts.display,       fontSize: 22, lineHeight: 24, fontVariant: ["tabular-nums"] }, // 94 in the ring
  body:       { fontFamily: fonts.body,          fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.bodyBold,      fontSize: 17, lineHeight: 25 },
  label:      { fontFamily: fonts.bodyBold,      fontSize: 15, lineHeight: 20 },  // buttons, chips
  caption:    { fontFamily: fonts.body,          fontSize: 14, lineHeight: 20 },  // meta lines, reasons
  micro:      { fontFamily: fonts.bodyBold,      fontSize: 13, lineHeight: 16 },  // badges, signal chips
  code:       { fontFamily: fonts.display,       fontSize: 48, lineHeight: 56, fontVariant: ["tabular-nums"] }, // one pickup-code digit
} satisfies Record<string, TextStyle>;

export const z = { base: 0, card: 1, fab: 10, banner: 100, toast: 110 } as const;

export const motion = {
  fast: 120, base: 220, slow: 360,
  bannerIn: 320, bannerOut: 200, bannerHold: 6000,
  stagger: 70, cardIn: 240, bar: 520, pulseStep: 420, loadingCopy: 1800,
} as const;

export const categoryEmoji: Record<Category, string> = {
  electronics: "🎧", id_card: "🪪", keys: "🔑", bottle: "🥤", bag: "🎒",
  clothing: "🧥", wallet: "👛", book: "📘", stationery: "✏️", other: "📦",
};
export const categoryLabel: Record<Category, string> = {
  electronics: "Electronics", id_card: "ID card", keys: "Keys", bottle: "Bottle", bag: "Bag",
  clothing: "Clothing", wallet: "Wallet", book: "Book", stationery: "Stationery", other: "Other",
};

export function matchTone(score: number) {
  return score >= 80
    ? { label: "Strong match", base: colors.match.strong, soft: colors.match.strongSoft, ink: colors.match.strongInk }
    : { label: "Possible match", base: colors.match.possible, soft: colors.match.possibleSoft, ink: colors.match.possibleInk };
}
```

## 2b. CSS variables for the web pages (`server/public/map.html`, `admin.html`)

Paste this block at the top of both pages so the map and the dashboard read as the same app. Values are copied from
`theme.ts`; if one changes, change both. No other colour literal appears in either page.

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Atkinson+Hyperlegible:wght@400;700&display=swap" rel="stylesheet">
```
```css
:root {
  --paper: #F4F6F1; --surface: #FFFFFF; --paper-deep: #E7ECE4; --line: #D5DDD3;
  --ink: #1F2D28; --ink-muted: #55656C; --ink-faint: #8A968F; --on-ink: #FFFFFF; --on-ink-muted: #C5D0CA;
  --accent: #B4236E; --accent-soft: #F8E3EE; --accent-ink: #8C1553; --trail-line: #E2A9C6;
  --strong: #1E7F4F; --strong-soft: #DDF1E4; --strong-ink: #125C38;
  --possible: #C99A06; --possible-soft: #FCEFC2; --possible-ink: #6B4A00;
  --claimed: #8A5A2B; --claimed-soft: #F1E6D8; --claimed-ink: #6B431D;
  --secret: #1D6FA5; --secret-soft: #DCEBF6; --secret-ink: #134F78;
  --lost: #C4501A; --lost-soft: #FBE6DA; --lost-ink: #86330E;
  --desk: #1F2D28; --danger: #B3261E; --danger-soft: #FBE4E2;
  --r-xs: 6px; --r-sm: 10px; --r-md: 14px; --r-card: 20px; --r-pill: 999px;
  --s1: 4px; --s2: 8px; --s3: 12px; --s4: 16px; --s5: 20px; --s6: 24px; --s7: 32px; --s8: 40px;
  --font-display: "Barlow Condensed", "Arial Narrow", system-ui, sans-serif;
  --font-body: "Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
html, body { margin: 0; background: var(--paper); color: var(--ink); font: 400 16px/1.5 var(--font-body); }
h1, h2, h3, .num { font-family: var(--font-display); font-weight: 700; font-variant-numeric: tabular-nums; }
.card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-card); padding: var(--s4); } /* no shadow */
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
```
Web type scale (dashboard, read from 3–5 m on a projector): page title 34/38 display 700, panel title 22/26 display 600,
KPI value 44/48 display 700 tabular, body 16/24, caption 14/20 `--ink-muted`, micro 13/16 bold.

**Chart.js mapping** (set once: `Chart.defaults.font.family = 'Atkinson Hyperlegible, system-ui'`, `Chart.defaults.color = ink-muted`,
`Chart.defaults.borderColor = line`, `animation.duration = 400`, legend off unless a chart has more than one series):

| Series | Colour | Used in |
|---|---|---|
| Lost | `--lost` | 30-day trend, places table bar, hour strip peak |
| Found | `--strong` | 30-day trend |
| Returned | `--claimed` | 30-day trend, recovery-rate column |
| Held now | `--desk` | places table, desk markers |
| Most-lost categories (single series) | `--ink` bars, the top bar `--lost` | bar chart |
| Time to return (hours) | `--claimed` bars, the median tick `--ink` | bar chart |
| AI / engine | `--accent` | AI auto-match share tile, engine feed marks, AI insight rings |
| Grid / axes | `--line` grid, `--ink-muted` ticks | every chart |

Lines are 2 px, no fill under them, no point dots except the hovered one (radius 4). Bars use `borderRadius: 4`, `maxBarThickness: 28`.
The hour strip and weekday cells are coloured along `heatStops` (empty cells `--paper-deep`), with the count printed in each cell.

**Leaflet mapping** (tiles: CARTO light per `09` §A, with OSM + CARTO attribution; it is already pale, so the overprint reads):

| Layer | Marker |
|---|---|
| Heat (lost frequency) | `L.heatLayer(points, { radius: 28, blur: 22, minOpacity: 0.25, gradient: heatStops })` |
| Lost | `circleMarker` r 6, fill `--lost`, stroke `--surface` 2 |
| Found | `circleMarker` r 6, fill `--strong`, stroke `--surface` 2 |
| Held at desks | a `divIcon` square 28×28, `--desk` fill, `--on-ink` count in display 700 16, `border-radius: 6px`; the selected desk gets a 3 px `--accent` ring |
| My trail | magenta control circles: hollow 14 px rings `--accent` 2.5 px, joined by a 3 px `--trail-line` polyline, stops numbered in time order; the latest stop is a double ring |
| Retrace / focus | filled `--accent` rank circle for #1, hollow rings for #2–#3, 28 px, the number inside, a slow pulse (off under reduced motion); place `short` in the tooltip |

Map chrome: zoom control bottom-right, attribution kept, legend bottom-left (hidden with `compact=1`), no fullscreen or Leaflet layer control (LayerChips drive layers). Place markers: hollow 12 px `--ink-muted` rings; official desks a filled `--desk` square.

## 3. Fonts (2 families)

**Barlow Condensed** (cartographic labels: titles, places, times, scores) and **Atkinson Hyperlegible** (body text,
designed by the Braille Institute for legibility under stress).

```bash
npx expo install expo-font @expo-google-fonts/barlow-condensed @expo-google-fonts/atkinson-hyperlegible
```

Root `app/_layout.tsx` (`expo-splash-screen` is already in the template):
```tsx
import { useEffect } from "react";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed";
import { AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from "@expo-google-fonts/atkinson-hyperlegible";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BarlowCondensed_600SemiBold, BarlowCondensed_700Bold,
    AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold,
  });
  useEffect(() => {
    if (error) console.warn("Fonts failed, using system fonts", error);
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);
  if (!loaded && !error) return null; // never block forever: render on error too
  return (/* providers + <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} /> */);
}
```
**Fallback:** if loading fails, the app still renders. Native falls back to the system font, and web uses the CSS stack
already inside `fonts.*`. Nothing else needs to change.

## 4. Components (`src/ui/*.tsx`)

All `Pressable`s use `({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]`. On web,
add `focused && { outlineStyle: "solid", outlineWidth: 2, outlineColor: colors.accent, outlineOffset: 2 }`.
Icons come from `@expo/vector-icons` `Ionicons` (it's in the template). Emoji are only used for item categories and signal chips.

**Screen** `{ children, scroll?: boolean = true, padBottom?: number }`
- `SafeAreaView` (react-native-safe-area-context, `edges={["top"]}`), `flex: 1, backgroundColor: colors.paper`.
- Inner: `width: "100%", maxWidth: size.maxContent, alignSelf: "center", paddingHorizontal: space[4]`. When `scroll`
  is set, use a `ScrollView` with `contentContainerStyle={{ paddingTop: space[2], paddingBottom: padBottom ?? space[10] + space[7] }}` (clears the FAB).

**Header** `{ title: string, subtitle?: string, right?: ReactNode }`
- Row `paddingTop: space[3], paddingBottom: space[5], alignItems: "flex-end", justifyContent: "space-between"`.
- Title `type.title, color: colors.ink`, left-aligned and never centred. Subtitle `type.caption, color: colors.inkMuted, marginTop: space[1]`.
- `right` is usually the user pill: `minHeight: 36, paddingHorizontal: space[3], borderRadius: radius.pill, borderWidth: 1,
  borderColor: colors.line, backgroundColor: colors.surface` with `type.label` "Elif" and `chevron-down` 14 `inkMuted`, plus `hitSlop: 8`.

**Card** `{ children, onPress?, tone?: "default" | "ai" }`
- `backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: space[4],
  marginBottom: space[3]`, `...shadow.none`. Cards sit flat on the map, so they get no shadow.
- `tone: "ai"` sets `borderColor: colors.trailLine` (it's used for AI result cards: match, retrace).

**ScoreRing** (inside MatchCard) `{ score: number }`
- A control circle: `width/height: size.scoreRing, borderRadius: 26, borderWidth: 3, borderColor: tone.base,
  backgroundColor: tone.soft, alignItems/justifyContent: "center"`. Text `type.score, color: tone.ink` shows the integer
  only, with no "%" sign. Use `tone = matchTone(score)`.

**MatchCard** `{ match: Match & { post: FoundPost }, onPress, onClaim }`
- A `Card tone="ai"`. Top row (`flexDirection: "row", gap: space[3]`): the thumb, then a column with `flex: 1`, then the ScoreRing.
- Thumb: `width/height: size.thumb, borderRadius: radius.md`. Use an `Image` with `resizeMode: "cover"` when there's a photo.
  Without one, show a `View` with `backgroundColor: colors.paperDeep` and centred text `fontSize: 30` holding `categoryEmoji[category]`.
- Column: `Badge tone={score>=80?"strong":"possible"}` with `matchTone().label`, then the title `type.heading, color: ink,
  marginTop: space[1]`, then two **separate** caption lines: "Found at {foundPlace short}, {HH:mm}" and "Held at {heldAtPlace short}".
- Reason: `type.caption, color: colors.inkMuted, marginTop: space[3]`, without quote marks, max 3 lines.
- Action row `marginTop: space[3], flexDirection: "row", justifyContent: "flex-end"`: `SecondaryButton` "This is mine".
  When `post.status === "returned"`, show `Badge tone="claimed"` "Returned" in its place; when `"claim_pending"`, Badge `tone="secret"` "Claim in review".

**RetraceCard** `{ guesses: RetraceGuess[] }`
- A `Card tone="ai"`. Heading `type.heading` "Where you probably left it", `marginBottom: space[3]`.
- Each row is `paddingVertical: space[3]`, with `borderTopWidth: 1, borderTopColor: colors.line` from the 2nd row on:
  - Line 1 (row, `alignItems: "center", gap: space[3]`): a rank ring `size.rank, borderRadius: 14, borderWidth: 2, borderColor: accent`.
    Rank 1 is filled: `backgroundColor: accent`, number `type.label color: onInk`. Ranks 2–3 are hollow (`surface`, number `accentInk`).
    Next comes the place `type.bodyStrong flex: 1`, then the probability `type.time color: accentInk` ("72%").
  - Bar: `marginTop: space[2], marginLeft: size.rank + space[3], height: 6, borderRadius: radius.xs, backgroundColor: paperDeep`.
    The fill is `height: 6, borderRadius: radius.xs, backgroundColor: rank === 1 ? accent : trailLine`, with width `${p}%` animated (see 5).
  - Reason: `type.caption, color: inkMuted, marginTop: space[2], marginLeft: size.rank + space[3]`.

**TimelineItem** `{ time: string, place: string, note?: string, duration?: string, signals: ItemSignal[], first?: boolean, latest?: boolean, last?: boolean }`
- Row with `flexDirection: "row"` and three columns:
  - Time: `width: 52`, `type.time, color: ink, textAlign: "right", paddingTop: 2`, `maxFontSizeMultiplier={1.3}`.
  - Rail: `width: 28, alignItems: "center"`. Ring: `width/height: size.ring, borderRadius: 7, borderWidth: 2.5, borderColor:
    accent, backgroundColor: paper, marginTop: 5`. When `latest`, draw a 20px ring with a 10px ring centred inside it (a double
    circle, like an orienteering finish). Below the ring, the line is `width: 2, flex: 1, backgroundColor: trailLine, marginTop: 2`
    and is hidden when `last`.
  - Content: `flex: 1, paddingLeft: space[2], paddingBottom: space[6]`. Place `type.heading color: ink`, then note and duration as
    `type.caption color: inkMuted` (two Texts, not joined with a dot).
- Signal chips: a `flexDirection: "row", flexWrap: "wrap", gap: space[2], marginTop: space[2]` wrapper. Each chip is
  `flexDirection: "row", alignItems: "center", gap: space[1], minHeight: 28, paddingHorizontal: space[2], borderRadius: radius.xs,
  backgroundColor: accentSoft`. Inside: emoji `fontSize: 14`, text `type.micro color: accentInk` "AirPods last connected", then the time `type.micro color: accentInk` "12:52".
- The privacy line under the list: `lock-closed` 14 `inkMuted` + `type.caption inkMuted` "Stored only on this phone".

**ChatBubble** `{ role: "user" | "ai", text: string }`
- User: `alignSelf: "flex-end", maxWidth: "82%", backgroundColor: ink, borderRadius: radius.card, borderBottomRightRadius: radius.xs,
  paddingVertical: space[3], paddingHorizontal: space[4], marginBottom: space[3]`. Text `type.body color: onInk`.
- AI: `alignSelf: "flex-start", maxWidth: "88%", backgroundColor: surface, borderWidth: 1, borderColor: line, borderRadius: radius.card,
  borderTopLeftRadius: radius.xs`, with the same padding. Text `type.body color: ink`. Above the bubble, add a speaker row
  (`flexDirection: "row", gap: space[2], marginBottom: space[1]`): a 10px hollow ring (`borderWidth: 2, borderColor: accent, borderRadius: 5`) and `type.micro color: accentInk` "Backtrack".
- AI cards (MatchCard/RetraceCard/the post button) render right under the AI bubble at full width.

**QuickReplyChip** `{ label: string, onPress }`
- `minHeight: size.touch, paddingHorizontal: space[4], borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.ink,
  backgroundColor: surface, justifyContent: "center"`. Text `type.label color: ink`. Chips sit in a horizontal `ScrollView`
  (`contentContainerStyle={{ gap: space[2], paddingHorizontal: space[4] }}`) right above the input.

**PrimaryButton / SecondaryButton** `{ label: string, onPress, icon?: IoniconName, loading?: boolean, disabled?: boolean, full?: boolean }`
- Shared: `minHeight: size.button, paddingHorizontal: space[5], borderRadius: radius.md, flexDirection: "row", alignItems: "center",
  justifyContent: "center", gap: space[2]`, `alignSelf: full ? "stretch" : "flex-start"`. Label `type.label`. Icon 18.
- Primary: `backgroundColor: ink`, label/icon `onInk`. Secondary: `backgroundColor: surface, borderWidth: 1.5, borderColor: ink`, label `ink`.
  SecondaryButton inside a card may use `minHeight: size.touch`.
- Disabled: `backgroundColor: paperDeep`, label `inkMuted` and no border. Loading: `ActivityIndicator` (`onInk` or `ink`) in place of the icon, keeping the label.
- Labels are a verb plus an object: "Post lost report", "Post found item", "Load demo day", "Check the answer".

**FAB** `{ label: string, icon: IoniconName, onPress }` (extended, for "I found something", icon `camera`)
- `position: "absolute", right: space[4], bottom: space[6], zIndex: z.fab, minHeight: 56, paddingHorizontal: space[5],
  borderRadius: radius.pill, backgroundColor: ink, flexDirection: "row", alignItems: "center", gap: space[2]`, `...shadow.float`.
  Label `type.label color: onInk`, icon 20 `onInk`.

**NotificationBanner** `{ title: string, body: string, onPress, onDismiss }`
- `position: "absolute", top: insets.top + space[2], left: space[3], right: space[3], zIndex: z.banner, backgroundColor: ink,
  borderRadius: radius.card, padding: space[4], flexDirection: "row", alignItems: "center", gap: space[3]`, `...shadow.banner`.
  Centre it with `maxWidth: size.maxContent` and `alignSelf: "center"` on web.
- Leading mark: a 36px ring, `borderRadius: 18, borderWidth: 3, borderColor: colors.match.strongOnInk`, with `Ionicons "locate"` 18 `strongOnInk` inside.
- Text column `flex: 1`: title `type.bodyStrong color: onInk`, body `type.caption color: onInkMuted` (max 2 lines). Trailing `chevron-forward` 18 `onInkMuted`.
- The whole banner is the Pressable and the press target. `accessibilityRole="button"`. No emoji in the title.

**EmptyState** `{ icon: IoniconName, title: string, body: string, action?: { label, onPress } }`
- `alignItems: "flex-start", paddingVertical: space[8]`. Icon inside a 56px `paperDeep` circle, then the title `type.heading ink`
  with `marginTop: space[4]`, then the body `type.body inkMuted marginTop: space[1]`, then the `PrimaryButton` with `marginTop: space[5]`.
- Copy tells the user what to do, for example: "No trail yet." / "Load the demo day to see where you've been today." / [Load demo day].

**LoadingState** `{ steps?: string[] }`. It's the AI wait and takes the place of the AI bubble while `/assist` runs.
- Default `steps = ["Retracing your day…", "Checking the found board…", "Ranking the places you visited…"]`. Change the step every `motion.loadingCopy`.
- Layout: the AI speaker row, then a row of three 12px hollow rings joined by 16px × 2px `trailLine` segments (a mini course),
  then the step text `type.body color: ink, marginTop: space[3]`. The rings pulse in sequence (see 5). No spinner, no skeleton.

**Badge** `{ label: string, tone: "strong" | "possible" | "claimed" | "secret" | "ai" | "lost" | "neutral" }`
- `alignSelf: "flex-start", minHeight: 24, paddingHorizontal: space[2] + 2, borderRadius: radius.pill, justifyContent: "center"`.
  Text `type.micro`, sentence case.
- Tones (bg / text): strong `match.strongSoft / match.strongInk`, possible `match.possibleSoft / match.possibleInk`, claimed
  `claimedSoft / claimedInk`, secret `secretSoft / secretInk` (prefix `lock-closed` 12), ai `accentSoft / accentInk`, lost `lostSoft / lostInk` (urgency "Urgent", prefix `alert-circle` 12), neutral `paperDeep / inkMuted`.
- The secret line on Snap & Post is a `secretSoft` row (`borderRadius: radius.md, padding: space[3]`) with `lock-closed` 18 `secret`
  and the text `type.caption secretInk` "Secret detail saved for verification. Only the owner will know it."

**CategoryEmoji** `{ category: Category, size?: number = 64 }`: a `paperDeep` square, `borderRadius: radius.md`, with centred
`categoryEmoji[category]` at `fontSize: size * 0.47`. Use it wherever a photo is missing. Category picker chips use `categoryLabel` with the emoji.


### New components (probability, capture, map, admin)

**ProbabilityRing** `{ value: number, size?: number = size.probRing, label?: string }` (match detail and the claim verdict)
- A control circle that fills like a course: `react-native-svg` (in Expo Go; `npx expo install react-native-svg`). A track `Circle`
  stroke `colors.paperDeep` width 8, and an arc stroke `tone.base` width 8, `strokeLinecap="round"`, `strokeDasharray` = circumference ×
  value/100, starting at 12 o'clock. Centre: the number `type.title color: tone.ink` plus a "%" in `type.caption inkMuted`. Under it, `label`
  (default `matchTone(value).label`) as `type.micro tone.ink`. `tone = matchTone(value)`; for a claim verdict use the strong tone for approve,
  `possible` for unsure and `danger` for reject. Fallback without svg: the ScoreRing at `size.probRing` with `borderWidth: 6`.
- `accessibilityLabel={`${value} percent, ${label}`}`. Counts 0 → value over `motion.slow` on first show only.

**BreakdownBars** `{ breakdown: MatchBreakdown }` (heading "Why we think it's yours")
- Four rows in fixed order: Visual, Attributes, Location, Time. Each row: label `type.label ink` (width 96), bar `flex: 1, height: 8,
  borderRadius: radius.xs, backgroundColor: paperDeep` with an `accent` fill, value `type.time accentInk` right (width 44, "%" omitted).
- Under each bar, one caption line (`type.caption inkMuted`) that explains the part from the data: Visual "Same case shape and hinge
  scratch", Attributes "Category, colour and brand agree", Location "Found where your AirPods last connected", Time "Found 1 h 10 min
  after you left". A value of 0 on Time fills nothing and the caption says "Found before you lost it, so it can't be yours".
- Footer caption: "Weights: visual 50, location 20, time 15, attributes 15." Bars animate with `07` §5.4.

**AnalysisPanel** `{ analysis: ItemAnalysis, provider: string, ms: number, onEdit(field) }` (Snap & Post review)
- `Card tone="ai"`. Speaker row "○ Backtrack read the photo", and on the right `type.caption inkMuted` "Groq · 1.4 s" (provider short name + seconds, 1 decimal).
- Title as an editable `TextInput` (`type.heading`, `paperDeep` bg, `radius.sm`). Then a definition list: each row `flexDirection: "row"`,
  key `type.caption inkMuted` width 112, value `type.body ink` `flex: 1`. Rows: Category (emoji + `categoryLabel`, then subcategory), Colour
  (+ secondary), Brand / model, Material, Condition, Estimated value ("Low", "Medium", "High").
- Features: neutral Badges, wrapping. Visible text: each string as a neutral Badge in quotes, names already masked by the AI ("E*** Y***");
  heading caption "Visible text (names masked)".
- Urgency: when `urgency === "high"`, Badge `tone="lost"` "Urgent" plus `urgencyReason` as a caption, at the top under the speaker row.
- Confidence: a last row "AI confidence" with `type.time` "91%"; under 60 it adds `type.caption lostInk` "Check the details before posting."

**MetadataPanel** `{ metadata: CaptureMetadata, place: Place | null, onFloor(n), onPlace() }` (Snap & Post, heading "Captured")
- `Card` (default tone). Rows like AnalysisPanel, values in `type.time` where numeric: Location "37.7412, 29.1003" + caption "± 8 m";
  Altitude "352 m" + "± 4 m"; Nearest place "Library study hall" + caption "24 m away"; Time "14:12"; Source Badge neutral ("GPS", "Photo EXIF",
  "Set by hand"). Null values read "Not available" in `inkMuted`, never "null" or "—".
- Floor: label "Floor (estimated)" and single-select chips "0" "1" "2" "3" (only up to `place.floors - 1`; hidden when `floors === 1`).
  Chips: `minHeight: size.touch, minWidth: size.touch, borderRadius: radius.pill`, unselected `surface` + `line` border, selected `ink` bg + `onInk`.
  The AI/altitude estimate is preselected with a caption "From altitude. Tap to correct." A manual pick changes only `floorEstimate`; `source` keeps how the position was captured.

**PickupCode** `{ code: string, placeShort: string, note: string }`
- Four digit boxes in a row, `gap: space[2]`: each `width: size.codeDigit, height: size.codeDigit + 8, borderRadius: radius.md,
  backgroundColor: paperDeep, borderWidth: 2, borderColor: ink`, digit `type.code ink` centred. No letter-spacing, no monospace.
- Above: `type.label inkMuted` "Pickup code". Below: `type.heading` "at {placeShort}" and `note` as caption. `accessibilityLabel` reads digits
  one by one ("4, 8, 2, 1"). `selectable` so it can be copied on web.

**LayerChips** `{ layers: LayerId[], active: Set<LayerId>, onToggle }` (Map tab, admin map)
- Multi-select chips in a horizontal ScrollView. Chip: `minHeight: size.touch, paddingHorizontal: space[3], borderRadius: radius.pill, borderWidth: 1.5`.
  Leading swatch 10 px: Heat = a 3-stop bar of `heatStops`, Lost `lost` dot, Found `match.strong` dot, Held at desks a `desk` square,
  My trail a hollow `accent` ring. Off: `surface` bg, `line` border, label `ink`. On: `ink` bg and border, label `onInk`, swatch unchanged.
- `accessibilityRole="switch"`, `accessibilityState={{ checked }}`.

**StatTile** (web only, `admin.html`) `{ label, value, unit?, delta?, tone?: "ai" }`
- `.card` with `min-height: 112px`. Label caption `--ink-muted` on top, value KPI 44/48 display 700 tabular, unit display 600 22 `--ink-muted`
  ("h", "%"), delta caption ("+12 vs last 30 days"; arrows as text "up 12", colour `--strong-ink` or `--lost-ink` and never colour alone).
  `tone: "ai"` adds a 10 px hollow `--accent` ring before the label (the AI auto-match share tile only).

## 5. Motion (core `Animated` only)

Reanimated ships in the default template, but **don't use it**. Core `Animated` needs no setup and behaves the same on
Expo Go and web. Use `useNativeDriver: true` for opacity/transform and `false` for widths. Import `Easing` from `react-native`.

| # | Moment | Spec |
|---|---|---|
| 1 | **Banner slide-in** | `translateY` -140 → 0 with `timing` `motion.bannerIn` (320 ms), `Easing.out(Easing.cubic)`, plus opacity 0 → 1. Hold `motion.bannerHold` (6 s), then exit -140 over `motion.bannerOut` (200 ms) with `Easing.in(Easing.cubic)`. Call `Vibration.vibrate(200)` on enter. |
| 2 | **AI thinking pulse** | For each of the 3 rings, loop `opacity` 0.25 → 1 → 0.25 and `scale` 0.85 → 1 → 0.85, with each half taking `motion.pulseStep` (420 ms) and `Easing.inOut(Easing.quad)`. Ring *i* starts after `i × 140 ms` via `Animated.delay` inside `Animated.loop(Animated.sequence(...))`. Stop the loop on unmount. |
| 3 | **AI result cards appear** | Only for the cards in a new AI reply (not lists, not screens): each card goes `opacity` 0 → 1 and `translateY` 8 → 0 over `motion.cardIn` (240 ms) with `Easing.out(Easing.cubic)`, and `Animated.stagger(motion.stagger /*70*/, ...)` runs them in order: bubble, match cards, retrace card, button. |
| 4 | **Probability bars fill** | After the retrace card appears, `Animated.Value` 0 → 1 over `motion.bar` (520 ms) with `Easing.out(Easing.cubic)` and a 60 ms stagger per row. `width: v.interpolate({ inputRange: [0, 1], outputRange: ["0%", `${p}%`] })`, `useNativeDriver: false`. |
| 5 | **Verified checkmark** | A 72px `match.strong` circle holding `Ionicons "checkmark"` 40 `onInk`. `scale` 0.6 → 1 via `Animated.spring({ friction: 6, tension: 120 })` together with `opacity` 0 → 1 over 160 ms, then the `type.display` "Verified" text fades in after 120 ms. Rejected uses the same layout with no spring: a `dangerSoft` circle with `close` in `danger`, plus the reason. |

Respect reduced motion: `AccessibilityInfo.isReduceMotionEnabled()`. When it's on, set the final values right away
and skip loops 2 and 4 (show the static rings and full bars).

## 6. Accessibility

- **Contrast:** body text ≥ 4.5:1 and large text/icons ≥ 3:1. Checked pairs: `ink`/`inkMuted` on `paper` and `surface` (≥ 5.3),
  `onInk` on `ink`, `accent` on white (6.2), every `*Ink` on its `*Soft` (≥ 5.0), and white on `match.strong` (5.0) and on `secret` (5.4).
  Never put text in `inkFaint`, `trailLine` or `match.possible` (yellow is a ring/border colour only, and its text is `possibleInk`).
- **Touch targets:** every pressable is ≥ `size.touch` (44) in both directions. Buttons are 52, chips and FAB ≥ 44. For small
  visuals (user pill, banner close) add `hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}`.
- **Font scaling:** leave `allowFontScaling` on. Never fix the height of a container that holds text (use `minHeight`). Set
  `maxFontSizeMultiplier={1.3}` only on the timeline time column, the ScoreRing number and the Badges. Rows wrap (`flexWrap`), they don't truncate titles.
- **Meaning is never colour alone:** every match colour comes with its text label ("Strong match"), and claimed/secret have a word or a lock icon.
- **Charts and maps:** every chart has a one-line text summary above it ("Most lost: ID cards, 96 in 60 days") and every map an `aria-label`/`accessibilityLabel` listing the top 3 places, so nothing depends on seeing colour. White on `lost` is 4.7:1, `lostInk` on `lostSoft` 8.4:1.
- **Labels:** icon-only pressables need an `accessibilityLabel`. Give the score ring `accessibilityLabel={`${score} percent match`}`
  and the banner `accessibilityLiveRegion="polite"` (Android).

## 7. Anti-slop rules (do NOT)

1. Add colours, font sizes, radii or shadows inline. If it's not in `theme.ts`, it doesn't ship. No `#000`, `#fff` or `#333` literals.
2. Use purple/violet, gradients, glows or a ✨ sparkle for "AI". The AI is shown by the magenta ring and the "Backtrack" speaker mark, and nothing else.
3. Write ALL-CAPS or letter-spaced labels. The wireframe's "STRONG MATCH 94%" becomes a Badge "Strong match" plus the ring "94".
4. Join meta strings with middle dots ("Library study hall · 13:32 · 2h ago"). Use separate caption lines or a comma. The only dots allowed are inside fixed labels: the place name "Security · Lost & Found" and the provider tag "Groq · 1.4 s".
5. Put shadows on cards or list rows. Only the FAB, the banner and sheets float.
6. Fade in every list item or screen. Entrance motion is only for a new AI reply (5.3), and the Found board just appears.
7. Put emoji in buttons, titles or the banner (use Ionicons), or append "→" to button text. Emoji are for categories and signal chips only.
8. Centre screen titles or body text. Everything is left-aligned except the user's chat bubbles.
9. Use a spinner or a shimmer skeleton for AI waits. Always use `LoadingState`. A plain `ActivityIndicator` is only for buttons.
10. Show raw errors or apologise ("Oops!", "Sorry"). Say what failed and where to fix it: "Couldn't reach Backtrack. Check Settings → API URL."
11. Reuse the template's `ThemedText`, `ParallaxScrollView`, `HelloWave` or tab icons. Delete them.
12. Use donut or gauge charts, 3D, gradient-filled areas, or a rainbow palette on the dashboard. Every chart colour comes from the §2b mapping, one hue per meaning.
13. Show an AI number without its basis. A probability always comes with its four-part breakdown or a one-line reason, and every AI output shows its provider ("Groq · 1.4 s", "fallback").
14. Let the AI look final. Wherever an AI verdict appears next to a claim, the staff decision is the larger, last element, and the copy says the desk decides.
