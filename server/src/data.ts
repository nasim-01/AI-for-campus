import { sendMatchPush } from './push'
import fs from 'node:fs'
import { campusZone, campusInstant, completedDemoDay, shiftDay } from './campus-time'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type {
  ItemAnalysis,
  Place,
  User,
  CaptureMetadata,
  FoundPost,
  LostReport,
  Claim,
  EngineEvent,
  Match,
  Notification,
  OwnedItem,
  TrailVisit,
  ItemSignal,
} from './types'
import { localized, type Lang, type Bilingual } from './i18n'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const seed = JSON.parse(fs.readFileSync(path.resolve(root, '../plan/05-seed-data.json'), 'utf8'))
export const places: Place[] = seed.places
export const place = (id: unknown) => places.find((p) => p.id === id)
export const now = () => new Date().toISOString()
export const uid = (prefix: string) => prefix + '_' + randomUUID()
export const categories = [
  'electronics',
  'id_card',
  'keys',
  'bottle',
  'bag',
  'clothing',
  'wallet',
  'book',
  'stationery',
  'other',
] as const
const line = z.string().trim().max(1000)
const optionalLine = line.nullable().default(null)
const lines = z.array(line).max(40).default([])
export const analysisSchema = z.object({
  title: line.min(1),
  category: z.enum(categories),
  subcategory: line.default(''),
  color: line.default(''),
  secondaryColor: optionalLine,
  brand: optionalLine,
  model: optionalLine,
  material: optionalLine,
  condition: z.enum(['new', 'good', 'worn', 'damaged']).default('good'),
  estimatedValue: z.enum(['low', 'medium', 'high']).default('medium'),
  features: lines,
  visibleText: lines,
  publicDescription: line.default(''),
  secretDetail: optionalLine,
  secretQuestion: optionalLine,
  keywords: lines,
  urgency: z.enum(['high', 'normal']).default('normal'),
  urgencyReason: optionalLine,
  suggestedDropoffPlaceId: optionalLine,
  confidence: z.number().min(0).max(100).default(90),
})
export const normalize = (s: string) =>
  s.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '')
// Identity documents are the one category where arbitrary OCR and owner names regularly
// appear in every model field. Keep common object/institution words, mask other words.
const idVocabulary = new Set(
  normalize(`PAÜ PAU Pamukkale Üniversitesi üniversitesi university Denizli Kınıklı Türkiye Turkish TC
 Student ID identity identification card badge bus transit photo holder plastic clear transparent on a an and with from in left
 at dining hall table blue lanyard white black back strap case name number includes visible found
 öğrenci kimlik kimliği kart kartı kartın kartlık kartlıkta şeffaf plastik kart askı askısı askılı askısında üniversite
 mavi lacivert siyah beyaz kırmızı yeşil gri sarı pembe turuncu askıyla üzerinde bulunan yemekhane masasında
 meals students IDs are needed for exams needed library turnstile the için gerekli yemek ve sınavlar
 yellow grey red green pink orange silver navy black leather campus school official holder içinde kılıf
 kısa kartında arka yüzü ile olan kenar kurumu baskılı etiket barkod logo üniversitenin kampüs`).split(/\s+/),
)
function maskCardText(value: string) {
  return mask(value).replace(/[\p{L}]+(?:\*+)?/gu, (w) =>
    w.includes('*') || idVocabulary.has(normalize(w)) ? w : w[0] + '***',
  )
}
export function mask(s: string) {
  return s
    .replace(/\b\d{6,}\b/g, '***')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '***')
    .replace(
      /((?:ad(?:ı)?\s*soyad(?:ı)?|name|student name)\s*[:=]\s*)([\p{L}' -]+)/giu,
      (_, label: string, name: string) =>
        label +
        name
          .trim()
          .split(/\s+/)
          .map((n) => n[0] + '***')
          .join(' '),
    )
}
export function analysis(raw: unknown): ItemAnalysis {
  const a = analysisSchema.parse(raw)
  a.subcategory ||= a.category
  if (!place(a.suggestedDropoffPlaceId)?.isOfficialDesk) a.suggestedDropoffPlaceId = null
  if (a.category === 'id_card') {
    // For identity documents retain only institution labels and previously masked initials.
    a.visibleText = a.visibleText.map((t) =>
      /^(pamukkale (üniversitesi|university)|paü|pau|student id|öğrenci kartı)$/iu.test(t.trim())
        ? t
        : t
            .split(/\s+/)
            .map((w) => (/^\p{L}/u.test(w) ? w[0] + '***' : '***'))
            .join(' '),
    )
    for (const k of [
      'title',
      'publicDescription',
      'subcategory',
      'brand',
      'model',
      'material',
      'urgencyReason',
    ] as const) {
      const value = a[k]
      if (value !== null) a[k] = maskCardText(value)
    }
    a.features = a.features.map(maskCardText)
    a.keywords = a.keywords.map(maskCardText)
  }
  for (const k of ['title', 'publicDescription', 'subcategory', 'color'] as const) a[k] = mask(a[k])
  a.features = a.features.map(mask)
  a.visibleText = a.visibleText.map(mask)
  a.keywords = a.keywords.map(mask)
  return a
}
export function resolveTime(s: string) {
  const m = /^(?:-(\d+)d )?(\d{2}):(\d{2})$/.exec(s)
  if (!m) return new Date(s).toISOString()
  return campusInstant(shiftDay(db.demoDate, -Number(m[1] ?? 0)), m[2] + ':' + m[3])
}
export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180,
    v =
      Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(v)))
}
export const metadataSchema = z.object({
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  altitudeM: z.number().nullish(),
  altitudeAccuracyM: z.number().nonnegative().nullish(),
  accuracyM: z.number().nonnegative().nullish(),
  headingDeg: z.number().nullish(),
  capturedAt: z.iso.datetime({ offset: true }).optional(),
  source: z.enum(['manual', 'device_gps', 'exif']).optional(),
  nearestPlaceId: line.nullish(),
  floorEstimate: z.number().int().nullish(),
  room: line.nullish(),
})
export function metadata(
  raw: unknown = {},
  fallbackPlace?: string,
): CaptureMetadata & { room: string | null } {
  const m = metadataSchema.parse(raw ?? {})
  const location = m.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : null
  const closest = location
    ? places.map((p) => ({ p, d: haversine(location, p) })).sort((a, b) => a.d - b.d)[0]
    : null
  // One building pin may cover several venues. A selected venue breaks a GPS tie.
  const selected = place(fallbackPlace ?? m.nearestPlaceId)
  const tied =
    closest &&
    closest.d <= 200 &&
    selected &&
    location &&
    Math.abs(haversine(location, selected) - closest.d) < 0.1
      ? selected
      : null
  const chosen =
    (m.source === 'manual' ? place(m.nearestPlaceId ?? fallbackPlace) : null) ??
    tied ??
    (closest && closest.d <= 200 ? closest.p : null) ??
    (!location ? place(m.nearestPlaceId ?? fallbackPlace) : null)
  const floor =
    chosen?.groundAltitudeM != null && m.altitudeM != null
      ? Math.round((m.altitudeM - chosen.groundAltitudeM) / 3.5)
      : (m.floorEstimate ?? null)
  return {
    lat: m.lat ?? null,
    lng: m.lng ?? null,
    altitudeM: m.altitudeM ?? null,
    altitudeAccuracyM: m.altitudeAccuracyM ?? null,
    accuracyM: m.accuracyM ?? null,
    headingDeg: m.headingDeg ?? null,
    capturedAt: m.capturedAt ?? now(),
    source: m.source ?? 'manual',
    nearestPlaceId: chosen?.id ?? null,
    distanceToPlaceM:
      location && chosen ? Math.round(haversine(location, chosen)) : closest ? Math.round(closest.d) : null,
    floorEstimate: floor == null || !chosen ? null : Math.max(0, Math.min(chosen.floors - 1, floor)),
    room: m.room ?? null,
  }
}
export type InternalFound = Omit<FoundPost, 'analysis' | 'hasSecret' | 'prediction'> & {
  analysis: ItemAnalysis
}
export type InternalLost = LostReport & { viaMatch?: boolean }
export type Personal = { items: OwnedItem[]; trail: TrailVisit[]; signals: ItemSignal[] }
export const db = {
  revision: 0,
  demoDate: completedDemoDay(seed, new Date()),
  users: [] as User[],
  found: [] as InternalFound[],
  lost: [] as InternalLost[],
  claims: [] as Claim[],
  events: [] as (EngineEvent & { textEn: string })[],
  matches: [] as (Match & { reasonLang?: Lang })[],
  notifications: [] as (Notification & { titleEn: string; bodyEn: string })[],
}
export function personal(id: string): Personal & { demoDate: string; demoTimeZone: string } {
  const data = structuredClone(seed.personal[id] ?? { items: [], trail: [], signals: [] }) as Personal
  for (const v of data.trail) {
    v.start = resolveTime(v.start)
    v.end = resolveTime(v.end)
  }
  for (const s of data.signals) s.at = resolveTime(s.at)
  return { ...data, demoDate: db.demoDate, demoTimeZone: campusZone }
}
export function event(
  kind: EngineEvent['kind'],
  text: string | Bilingual,
  extra: Partial<Pick<EngineEvent, 'ms' | 'provider'>> = {},
) {
  db.events.unshift({
    id: uid('e'),
    kind,
    text: typeof text === 'string' ? text : text.tr,
    textEn: typeof text === 'string' ? text : text.en,
    at: now(),
    ...extra,
  })
  db.events.length = Math.min(200, db.events.length)
}
export function notify(
  userId: string,
  kind: Notification['kind'],
  title: Bilingual,
  body: Bilingual,
  refs: Partial<Pick<Notification, 'foundId' | 'lostId' | 'claimId'>> = {},
) {
  const id = uid('n')
  db.notifications.unshift({
    id,
    userId,
    kind,
    title: title.tr,
    titleEn: title.en,
    body: body.tr,
    bodyEn: body.en,
    read: false,
    createdAt: now(),
    foundId: null,
    lostId: null,
    claimId: null,
    ...refs,
  })
  if (kind === 'match') sendMatchPush(userId, id)
}
export function notificationView(n: (typeof db.notifications)[number], lang: Lang): Notification {
  const { titleEn, bodyEn, ...rest } = n
  return lang === 'en' ? { ...rest, title: titleEn, body: bodyEn } : rest
}
export function eventView(e: (typeof db.events)[number], lang: Lang): EngineEvent {
  const { textEn, ...rest } = e
  return lang === 'en' ? { ...rest, text: textEn } : rest
}
export function staffFor(desk: string) {
  const staff = db.users.filter((u) => u.role === 'staff')
  const local = staff.filter((u) => u.deskPlaceId === desk)
  return local.length ? local : staff
}
export function safeAnalysis(value: ItemAnalysis) {
  const { secretDetail, secretQuestion, ...safe } = value
  const hidden = [secretDetail, secretQuestion].filter((s): s is string => !!s)
  const clean = (s: string) => (hidden.some((v) => normalize(s).includes(normalize(v))) ? '…' : s)
  for (const [k, v] of Object.entries(safe)) {
    if (typeof v === 'string') Object.assign(safe, { [k]: clean(v) })
    if (Array.isArray(v)) Object.assign(safe, { [k]: v.map(clean) })
  }
  return safe
}
export function pname(id: string | null, lang: Lang) {
  const p = place(id)
  return p ? (lang === 'tr' ? (p.shortTr ?? localized(p.short, 'tr')) : p.short) : '—'
}
