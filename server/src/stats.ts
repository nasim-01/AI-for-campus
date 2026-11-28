import {
  db,
  places,
  place,
  safeAnalysis,
  now,
  pname,
  categories,
  type InternalFound,
  type InternalLost,
} from './data'
import { categoryNames, localized, trText, type Lang } from './i18n'
import { rng } from './history'
import type { Category, Stats, Prediction, FoundPost, MapPoint } from './types'
const DAY = 864e5
const start = (days: number) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - days + 1)
  return d.getTime()
}
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
function median(rows: InternalLost[]) {
  const xs = rows
    .filter((r) => r.resolvedAt)
    .map((r) => (Date.parse(r.resolvedAt!) - Date.parse(r.createdAt)) / 36e5)
    .sort((a, b) => a - b)
  if (!xs.length) return null
  const m = Math.floor(xs.length / 2)
  return Math.round((xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2) * 10) / 10
}
const dayKey = (d: Date) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
export function stats(days: number, lang: Lang): Stats {
  const t = start(days),
    lost = db.lost.filter((r) => Date.parse(r.createdAt) >= t),
    found = db.found.filter((r) => Date.parse(r.foundAt) >= t)
  const returned = lost.filter((r) => r.status === 'returned'),
    held = db.found.filter((f) => f.status === 'open' && f.custody === 'at_desk')
  const byCategory = categories.map((category) => {
    const l = lost.filter((x) => x.analysis.category === category),
      n = l.filter((x) => x.resolvedAt).length
    return {
      category,
      lost: l.length,
      found: found.filter((x) => x.analysis.category === category).length,
      returned: n,
      recoveryRate: pct(n, l.length),
      medianHoursToReturn: median(l),
    }
  })
  const byPlace = places.map((p) => ({
    placeId: p.id,
    lost: lost.filter((x) => (x.lastSeenPlaceId ?? x.likelyPlaceIds[0]) === p.id).length,
    found: found.filter((x) => x.foundPlaceId === p.id).length,
    heldNow: held.filter((x) => x.heldAtPlaceId === p.id).length,
  }))
  const byHour = Array<number>(24).fill(0),
    byWeekday = Array<number>(7).fill(0)
  const daily = Array.from({ length: Math.min(days, 30) }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - Math.min(days, 30) + 1 + i)
    return { date: dayKey(d), lost: 0, found: 0, returned: 0 }
  })
  const dates = new Map(daily.map((d) => [d.date, d]))
  for (const l of lost) {
    const d = new Date(l.lastSeenAt ?? l.createdAt)
    byHour[d.getHours()]++
    byWeekday[(d.getDay() + 6) % 7]++
    const day = dates.get(dayKey(new Date(l.createdAt)))
    if (day) day.lost++
  }
  for (const l of db.lost) {
    if (l.resolvedAt) {
      const day = dates.get(dayKey(new Date(l.resolvedAt)))
      if (day) day.returned++
    }
  }
  for (const f of found) {
    const day = dates.get(dayKey(new Date(f.foundAt)))
    if (day) day.found++
  }
  const confirmed = new Set(db.matches.filter((m) => m.status === 'confirmed').map((m) => m.lostId))
  return {
    kpis: {
      lostTotal: lost.length,
      foundTotal: found.length,
      returnedTotal: returned.length,
      recoveryRate: pct(returned.length, lost.length),
      medianHoursToReturn: median(returned) ?? 0,
      heldNow: held.length,
      activeMatches: db.matches.filter((m) => m.status === 'suggested' || m.status === 'notified').length,
      aiAutoMatchShare: pct(
        returned.filter((r) => r.viaMatch || confirmed.has(r.id)).length,
        returned.length,
      ),
    },
    byCategory,
    byPlace,
    byHour,
    byWeekday,
    daily,
    aging: held
      .map((f) => ({
        foundId: f.id,
        title: localized(f.analysis.title, lang),
        heldAtPlaceId: f.heldAtPlaceId,
        days: Math.floor((Date.now() - Date.parse(f.foundAt)) / DAY),
      }))
      .filter((f) => f.days > 7)
      .sort((a, b) => b.days - a.days),
    topFinders: db.users.filter((u) => u.role === 'student').sort((a, b) => b.karma - a.karma),
  }
}
export function prediction(cat: Category, placeId: string | null, lang: Lang): Prediction {
  const t = start(60),
    rows = db.lost.filter((r) => r.analysis.category === cat && Date.parse(r.createdAt) >= t)
  const local = rows.filter((r) => r.lastSeenPlaceId === placeId),
    rate = (xs: InternalLost[]) => pct(xs.filter((r) => r.resolvedAt).length, xs.length)
  const rateValue = local.length >= 5 ? Math.round((rate(rows) + rate(local)) / 2) : rate(rows)
  const hours = median(rows),
    localHours = median(local)
  const n = categoryNames[cat]
  return {
    claimLikelihood: rateValue,
    expectedHoursToClaim:
      local.length >= 5 && localHours !== null && hours !== null
        ? Math.round((hours + localHours) / 2)
        : hours,
    basis: trText(
      lang,
      `Son 60 gündeki ${rows.length} ${n[0]} kaydına dayanır.`,
      `Based on ${rows.length} campus reports for ${n[1]} in the last 60 days.`,
    ),
  }
}
export function publicFound(f: InternalFound, lang: Lang): FoundPost {
  const a = safeAnalysis(f.analysis)
  return {
    ...f,
    photoUrl: f.analysis.secretDetail || a.category === 'id_card' ? null : f.photoUrl,
    analysis: localized(a, lang),
    heldNote: localized(f.heldNote, lang),
    hasSecret: !!f.analysis.secretDetail,
    prediction: prediction(a.category, f.foundPlaceId, lang),
  }
}
export function mapPoints(days: number, layers: string[], focus: string[], lang: Lang) {
  const points: (MapPoint & { categoryCounts?: Record<string, number> })[] = [],
    t = start(days)
  function pointFor(
    kind: MapPoint['kind'],
    placeId: string,
    id: string,
    title: string,
    at: string,
    weight = 1,
    categoryCounts?: Record<string, number>,
  ) {
    const p = place(placeId)
    if (!p) return
    const hash = Array.from(id).reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 17),
      r = rng(hash),
      j = kind === 'lost' || kind === 'found'
    points.push({
      lat: p.lat + (j ? ((r() - 0.5) * 30) / 111320 : 0),
      lng: p.lng + (j ? ((r() - 0.5) * 30) / (111320 * Math.cos((p.lat * Math.PI) / 180)) : 0),
      kind,
      placeId,
      id,
      title: localized(title, lang),
      at,
      weight,
      ...(categoryCounts && { categoryCounts }),
    })
  }
  if (layers.includes('lost'))
    for (const l of db.lost) {
      if (Date.parse(l.createdAt) >= t)
        pointFor(
          'lost',
          l.lastSeenPlaceId ?? l.likelyPlaceIds[0],
          l.id,
          safeAnalysis(l.analysis).title,
          l.lastSeenAt ?? l.createdAt,
        )
    }
  if (layers.includes('found'))
    for (const f of db.found) {
      if (Date.parse(f.foundAt) >= t)
        pointFor('found', f.foundPlaceId, f.id, safeAnalysis(f.analysis).title, f.foundAt)
    }
  if (layers.includes('held'))
    for (const p of places.filter((p) => p.isOfficialDesk)) {
      const held = db.found.filter(
        (f) => f.heldAtPlaceId === p.id && f.custody === 'at_desk' && f.status === 'open',
      )
      if (held.length) {
        const counts: Record<string, number> = {}
        for (const f of held) counts[f.analysis.category] = (counts[f.analysis.category] ?? 0) + 1
        pointFor('held', p.id, p.id, pname(p.id, lang), now(), held.length, counts)
      }
    }
  for (const id of [...new Set(focus)]) pointFor('retrace', id, id, pname(id, lang), now())
  return points
}
