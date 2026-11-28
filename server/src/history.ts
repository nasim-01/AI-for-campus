import {
  analysis,
  db,
  metadata,
  place,
  places,
  resolveTime,
  seed,
  haversine,
  type InternalFound,
  type InternalLost,
} from './data'
import type { Category } from './types'
import { campusDay, campusInstant, completedDemoDay, shiftDay } from './campus-time'
export function rng(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function history(reference: Date) {
  const m = seed.historyModel,
    r = rng(m.seed)
  function pick<T>(xs: T[]): T {
    return xs[Math.floor(r() * xs.length)]
  }
  function weighted(weights: Record<string, number>) {
    let n = r() * Object.values(weights).reduce((a, b) => a + b, 0)
    for (const [k, v] of Object.entries(weights)) {
      n -= v
      if (n < 0) return k
    }
    return Object.keys(weights)[0]
  }
  function poisson(lambda: number) {
    let n = 0,
      p = 1
    do {
      n++
      p *= r()
    } while (p > Math.exp(-lambda))
    return n - 1
  }
  const people = db.users.filter((u) => u.role === 'student')
  const category = () => weighted(m.categoryWeights) as Category
  const atPlace = (cat: Category) =>
    weighted(
      Object.fromEntries(
        Object.entries(m.placeWeights).map(([p, w]) => [
          p,
          Number(w) * (m.categoryPlaceBoost[cat]?.[p] ?? 1),
        ]),
      ),
    )
  const makeItem = (cat: Category) =>
    analysis({ title: pick<string>(m.titles[cat]), category: cat, color: pick<string>(m.colors) })
  const hour = () => Number(weighted(m.hourWeights))
  let serial = 0
  const makeFound = (a: InternalFound['analysis'], where: string, at: string, ret: InternalLost | null) => {
    const held = weighted(m.heldAtForUnreturned),
      p = place(where)!
    db.found.push({
      id: 'hf_' + ++serial,
      finderId: pick(people).id,
      analysis: a,
      photoUrl: null,
      metadata: metadata({ lat: p.lat, lng: p.lng, capturedAt: at, source: 'device_gps' }, p.id),
      foundPlaceId: where,
      foundAt: at,
      heldAtPlaceId: held,
      heldNote: '',
      custody: 'at_desk',
      status: ret ? 'returned' : todayStart.getTime() - Date.parse(at) > 30 * 864e5 ? 'expired' : 'open',
      returnedTo: ret?.ownerId ?? null,
      returnedAt: ret?.resolvedAt ?? null,
      createdAt: at,
      synthetic: true,
    })
  }
  const today = campusDay(reference)
  const todayStart = new Date(campusInstant(today, '00:00'))
  for (let day = m.days; day >= 1; day--) {
    const date = shiftDay(today, -day)
    const iso = () => {
      const hh = String(hour()).padStart(2, '0'),
        mm = String(Math.floor(r() * 60)).padStart(2, '0')
      return campusInstant(date, hh + ':' + mm)
    }
    const n = poisson(
      [0, 6].includes(new Date(date + 'T00:00:00Z').getUTCDay()) ? m.lostPerWeekendDay : m.lostPerWeekday,
    )
    let paired = 0
    for (let i = 0; i < n; i++) {
      const cat = category(),
        item = makeItem(cat),
        p = atPlace(cat),
        at = iso(),
        owner = pick(people)
      const recovered = r() < m.recoveryRate[cat]
      const gaussian = Math.sqrt(-2 * Math.log(Math.max(1e-8, r()))) * Math.cos(2 * Math.PI * r())
      const duration = Math.max(0.55, m.medianHoursToReturn[cat] * Math.exp(m.hoursSigma * gaussian))
      const returnedAt = new Date(Date.parse(at) + duration * 36e5).toISOString()
      const returned = recovered && Date.parse(returnedAt) <= todayStart.getTime()
      const lost: InternalLost = {
        id: 'hl_' + ++serial,
        ownerId: owner.id,
        itemId: null,
        analysis: item,
        lastSeenAt: at,
        lastSeenPlaceId: p,
        likelyPlaceIds: [p],
        createdAt: at,
        resolvedAt: returned ? returnedAt : null,
        status: returned ? 'returned' : 'open',
        synthetic: true,
        viaMatch: returned && r() < m.aiAutoMatchShare,
      }
      db.lost.push(lost)
      if (returned) {
        const near = [...places]
          .filter((x) => x.id !== p)
          .sort((a, b) => haversine(a, place(p)!) - haversine(b, place(p)!))[0]
        makeFound(
          item,
          r() < 0.8 ? p : near.id,
          new Date(Date.parse(at) + Math.min(duration - 0.01, 0.5 + r() * 5.5) * 36e5).toISOString(),
          lost,
        )
        paired++
      }
    }
    const target = n * m.foundPerLost,
      extra = Math.floor(target) + (r() < target % 1 ? 1 : 0) - paired
    for (let i = 0; i < extra; i++) {
      const cat = category()
      makeFound(makeItem(cat), atPlace(cat), iso(), null)
    }
  }
}
export function reset(reference = new Date()) {
  db.revision++
  db.demoDate = completedDemoDay(seed, reference)
  db.users = structuredClone(seed.users)
  db.found = seed.found.map((f: InternalFound) => {
    const p = place(f.foundPlaceId)!,
      foundAt = resolveTime(f.foundAt)
    return {
      ...f,
      analysis: analysis(f.analysis),
      foundAt,
      createdAt: resolveTime(f.createdAt),
      metadata: metadata(
        {
          lat: p.lat,
          lng: p.lng,
          accuracyM: 12,
          source: 'device_gps',
          capturedAt: foundAt,
        },
        p.id,
      ),
      custody: place(f.heldAtPlaceId)?.isOfficialDesk ? 'at_desk' : 'with_finder',
      returnedTo: null,
      returnedAt: null,
    }
  })
  db.lost = seed.lost.map((l: InternalLost) => ({
    ...l,
    hasReferencePhoto: false,
    analysis: analysis(l.analysis),
    lastSeenAt: l.lastSeenAt ? resolveTime(l.lastSeenAt) : null,
    createdAt: resolveTime(l.createdAt),
  }))
  db.events = []
  db.matches = []
  db.claims = []
  db.notifications = []
  history(reference)
}
