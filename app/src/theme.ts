import { Platform, type TextStyle } from 'react-native';
import type { Category } from './types';

// Orienteering-map palette. Every colour has one meaning; don't add new ones inline.
export const colors = {
  paper: '#F4F6F1', // map paper: screen background
  surface: '#FFFFFF', // cards, AI bubbles, inputs on cards
  paperDeep: '#E7ECE4', // inputs, emoji tiles, probability-bar tracks, signal chips (neutral)
  line: '#D5DDD3', // 1px hairlines and card borders
  ink: '#1F2D28', // body text, primary button, user bubble, banner
  inkMuted: '#55656C', // secondary text and placeholders (5.3:1 on paper)
  inkFaint: '#8A968F', // icons, disabled borders. NEVER for text
  onInk: '#FFFFFF', // text on ink
  onInkMuted: '#C5D0CA', // secondary text on ink

  accent: '#B4236E', // magenta course overprint: trail rings, AI mark, retrace bars, focus
  ai: '#B4236E', // alias of accent, so code can say "this is the AI"
  accentSoft: '#F8E3EE', // AI-tinted backgrounds, signal chips
  accentInk: '#8C1553', // magenta text on accentSoft or white
  trailLine: '#E2A9C6', // the line between trail stops

  match: {
    strong: '#1E7F4F',
    strongSoft: '#DDF1E4',
    strongInk: '#125C38',
    strongOnInk: '#7FD6A4', // score >= 80
    possible: '#C99A06',
    possibleSoft: '#FCEFC2',
    possibleInk: '#6B4A00', // 50–79
  },
  claimed: '#8A5A2B',
  claimedSoft: '#F1E6D8',
  claimedInk: '#6B431D', // contour brown: returned/claimed
  secret: '#1D6FA5',
  secretSoft: '#DCEBF6',
  secretInk: '#134F78', // water blue: secret detail + verification
  lost: '#C4501A',
  lostSoft: '#FBE6DA',
  lostInk: '#86330E', // burnt orange: lost reports, urgency badge, heat peak
  desk: '#1F2D28', // building black (= ink): official desks holding items
  danger: '#B3261E',
  dangerSoft: '#FBE4E2', // errors and "Rejected" only
} as const;

// Lost-frequency heat (leaflet.heat gradient + the admin hour strip): open land → rough → lost → overprint.
export const heatStops = { 0.2: '#FCEFC2', 0.45: '#C99A06', 0.7: '#C4501A', 1.0: '#8C1553' } as const;

export const space = [0, 4, 8, 12, 16, 20, 24, 32, 40, 56, 72] as const; // space[4] = 16 = screen gutter

export const radius = { xs: 6, sm: 10, md: 14, card: 20, sheet: 28, pill: 999 } as const;

export const size = {
  touch: 44,
  button: 52,
  ring: 14,
  ringLatest: 20,
  rank: 28,
  scoreRing: 52,
  probRing: 88,
  thumb: 64,
  codeDigit: 64,
  miniMap: 180,
  maxContent: 560,
} as const;

export const shadow = {
  none: {},
  float: {
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  banner: {
    shadowColor: colors.ink,
    shadowOpacity: 0.24,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
} as const;

// Weight lives in the family name. Never set fontWeight on these (Android drops custom fonts when you do).
const web = Platform.OS === 'web';
const stack = (name: string, fallback: string) => (web ? `${name}, ${fallback}` : name);
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const fonts = {
  display: stack('BarlowCondensed_700Bold', `"Arial Narrow", ${SANS}`), // 700
  displayMedium: stack('BarlowCondensed_600SemiBold', `"Arial Narrow", ${SANS}`), // 600
  body: stack('AtkinsonHyperlegible_400Regular', SANS), // 400
  bodyBold: stack('AtkinsonHyperlegible_700Bold', SANS), // 700
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.2 }, // "Verified", empty-state hero
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34 }, // screen titles
  heading: { fontFamily: fonts.displayMedium, fontSize: 21, lineHeight: 26 }, // card titles, place names
  time: { fontFamily: fonts.displayMedium, fontSize: 18, lineHeight: 22, fontVariant: ['tabular-nums'] }, // 12:52, 72%
  score: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, fontVariant: ['tabular-nums'] }, // 94 in the ring
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 25 },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20 }, // buttons, chips
  caption: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }, // meta lines, reasons
  micro: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 16 }, // badges, signal chips
  code: { fontFamily: fonts.display, fontSize: 48, lineHeight: 56, fontVariant: ['tabular-nums'] }, // one pickup-code digit
} satisfies Record<string, TextStyle>;

export const z = { base: 0, card: 1, fab: 10, banner: 100, toast: 110 } as const;

export const motion = {
  fast: 120,
  base: 220,
  slow: 360,
  bannerIn: 320,
  bannerOut: 200,
  bannerHold: 6000,
  stagger: 70,
  cardIn: 240,
  bar: 520,
  pulseStep: 420,
  loadingCopy: 1800,
} as const;

export const categoryEmoji: Record<Category, string> = {
  electronics: '🎧',
  id_card: '🪪',
  keys: '🔑',
  bottle: '🥤',
  bag: '🎒',
  clothing: '🧥',
  wallet: '👛',
  book: '📘',
  stationery: '✏️',
  other: '📦',
};
export const categoryLabel: Record<Category, string> = {
  electronics: 'Electronics',
  id_card: 'ID card',
  keys: 'Keys',
  bottle: 'Bottle',
  bag: 'Bag',
  clothing: 'Clothing',
  wallet: 'Wallet',
  book: 'Book',
  stationery: 'Stationery',
  other: 'Other',
};

export function matchTone(score: number) {
  return score >= 80
    ? {
        label: 'Strong match',
        base: colors.match.strong,
        soft: colors.match.strongSoft,
        ink: colors.match.strongInk,
      }
    : {
        label: 'Possible match',
        base: colors.match.possible,
        soft: colors.match.possibleSoft,
        ink: colors.match.possibleInk,
      };
}
