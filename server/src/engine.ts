import {
  db,
  event,
  notify,
  haversine,
  normalize,
  pname,
  place,
  uid,
  now,
  seed,
  type InternalLost,
  type InternalFound,
} from './data'
import { bi, localized, trText, type Lang } from './i18n'
import { scoreCandidates } from './tasks'
import { ruleVisual, offlineComparison } from './similarity'
import type { MatchBreakdown, ItemAnalysis, Match } from './types'
export const compatible = (a: ItemAnalysis, b: ItemAnalysis) =>
  a.category === b.category || a.category === 'other' || b.category === 'other'
export const liveLost = (l: InternalLost) => !l.synthetic && ['open', 'matched'].includes(l.status)
function color(s: string) {
  return normalize(localized(s, 'en'))
    .replace(/navy(?: blue)?|mavi|lacivert/g, 'blue')
    .replace('gray', 'grey')
}
export function compare(l: InternalLost, f: InternalFound, visual = ruleVisual(l.analysis, f.analysis)) {
  const a = l.analysis,
    b = f.analysis,
    p = place(f.foundPlaceId),
    origin = place(l.lastSeenPlaceId ?? l.likelyPlaceIds[0])
  const index = l.likelyPlaceIds.indexOf(f.foundPlaceId)
  const location =
    f.foundPlaceId === l.lastSeenPlaceId
      ? 100
      : index >= 0 && index < 3
        ? [100, 75, 55][index]
        : p && origin
          ? Math.round(100 * Math.exp(-haversine(p, origin) / 400))
          : 50
  const hours = l.lastSeenAt ? (Date.parse(f.foundAt) - Date.parse(l.lastSeenAt)) / 36e5 : null
  const time =
    hours === null
      ? 50
      : hours < 0
        ? 0
        : hours <= 6
          ? 100
          : Math.max(30, Math.round(100 - (70 * (hours - 6)) / 66))
  const attributes =
    (a.category === b.category ? 40 : 0) +
    (a.color && b.color && color(a.color) === color(b.color) ? 30 : 0) +
    (!a.brand || !b.brand ? 15 : normalize(a.brand) === normalize(b.brand) ? 30 : 0)
  const breakdown: MatchBreakdown = { visual: Math.round(visual), attributes, location, time }
  let probability = Math.round(0.5 * visual + 0.2 * location + 0.15 * time + 0.15 * attributes)
  if (!time) probability = Math.min(probability, 20)
  if (!compatible(a, b)) probability = Math.min(probability, 25)
  return { probability, breakdown }
}
type Job = { type: 'lost' | 'found'; id: string; lang: Lang; revision: number; sweep?: boolean }
type Visual = { visual: number; reason: string; provider: string }
const queue: Job[] = []
const scores = new Map<string, Visual>()
const seedIds = new Set<string>([...seed.lost, ...seed.found].map((record) => record.id))
let busy = false
export function resetEngine() {
  queue.length = 0
  scores.clear()
}
export function enqueue(type: Job['type'], id: string, lang: Lang, sweep = false) {
  if (queue.some((j) => j.type === type && j.id === id && j.revision === db.revision)) return
  queue.push({ type, id, lang, revision: db.revision, sweep })
  setImmediate(drain)
}
async function drain() {
  if (busy) return
  busy = true
  try {
    while (queue.length) {
      const j = queue.shift()!
      if (j.revision !== db.revision) continue
      try {
        await run(j)
      } catch {
        if (j.revision === db.revision)
          event(
            'provider_fallback',
            bi(
              'Eşleştirme bir sonraki taramada yeniden denenecek.',
              'Matching will retry during the next sweep.',
            ),
          )
      }
    }
  } finally {
    busy = false
  }
}
function record(l: InternalLost, f: InternalFound, s: Visual, lang: Lang) {
  if (!liveLost(l) || f.status !== 'open') return 0
  const { probability, breakdown } = compare(l, f, s.visual)
  if (probability < 50) return probability
  let m = db.matches.find((x) => x.lostId === l.id && x.foundId === f.id)
  if (m && ['dismissed', 'confirmed'].includes(m.status)) return probability
  if (!m) {
    m = {
      id: uid('m'),
      lostId: l.id,
      foundId: f.id,
      probability,
      breakdown,
      reason: s.reason,
      reasonLang: lang,
      status: 'suggested',
      createdAt: now(),
    }
    db.matches.unshift(m)
  } else if (probability >= m.probability) Object.assign(m, { probability, breakdown, reason: s.reason })
  if (m.probability >= 70 && m.status === 'suggested') {
    m.status = 'notified'
    l.status = 'matched'
    const floor = f.metadata.floorEstimate
    const details = bi(
      `%${probability} · ${pname(f.foundPlaceId, 'tr')}${floor == null ? '' : ', ' + floor + '. kat'} · Teslim yeri: ${pname(f.heldAtPlaceId, 'tr')}`,
      `${probability}% · ${pname(f.foundPlaceId, 'en')}${floor == null ? '' : ', floor ' + floor} · Held at ${pname(f.heldAtPlaceId, 'en')}`,
    )
    notify(
      l.ownerId,
      'match',
      bi(
        'Olası eşleşme: ' + localized(l.analysis.title, 'tr'),
        'Possible match for ' + localized(l.analysis.title, 'en'),
      ),
      details,
      { foundId: f.id, lostId: l.id },
    )
    event(
      'notified',
      bi(
        `%${probability} eşleşme için öğrenciye bildirim gönderildi.`,
        `Owner notified of a ${probability}% match.`,
      ),
    )
  }
  return probability
}
async function run(j: Job) {
  const start = Date.now()
  const isFound = j.type === 'found'
  const subject = isFound
    ? db.found.find((f) => f.id === j.id && f.status === 'open')
    : db.lost.find((l) => l.id === j.id && liveLost(l))
  if (!subject || subject.synthetic) return
  const candidates = (
    isFound
      ? db.lost.filter((l) => liveLost(l) && l.ownerId !== (subject as InternalFound).finderId)
      : db.found.filter(
          (f) =>
            !f.synthetic &&
            f.status === 'open' &&
            f.finderId !== (subject as InternalLost).ownerId &&
            (!j.sweep || Date.parse(f.foundAt) >= Date.now() - 72 * 36e5),
        )
  )
    .filter((c) => compatible(c.analysis, subject.analysis))
    .filter((c) => {
      const lost = (isFound ? c : subject) as InternalLost
      const found = (isFound ? subject : c) as InternalFound
      // Immutable timestamps already cap these pairs at 20%, below every display threshold.
      return !lost.lastSeenAt || Date.parse(found.foundAt) >= Date.parse(lost.lastSeenAt)
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 25)
  const key = (id: string) => (isFound ? j.id + '/' + id : id + '/' + j.id)
  const fresh = candidates.filter((c) => !scores.has(key(c.id)))
  // Both halves of a fixture pair are known at boot. Sweeping those pairs needs
  // no external request. New uploads and reports still use the configured model.
  const online = fresh.filter((c) => !(j.sweep && seedIds.has(subject.id) && seedIds.has(c.id)))
  for (const c of fresh) {
    if (online.includes(c)) continue
    scores.set(key(c.id), {
      ...offlineComparison(subject.analysis, c.analysis, j.lang),
      provider: 'fallback',
    })
  }
  if (online.length) {
    const results = await scoreCandidates(subject, online, j.lang)
    if (j.revision !== db.revision) return
    for (const r of results) scores.set(key(r.id), r)
  }
  let best = 0,
    provider = 'fallback'
  for (const c of candidates) {
    const s = scores.get(key(c.id))
    if (!s) continue
    provider = s.provider
    const l = (isFound ? c : subject) as InternalLost,
      f = (isFound ? subject : c) as InternalFound
    best = Math.max(best, record(l, f, s, j.lang))
  }
  if (!j.sweep || fresh.length)
    event(
      'scored',
      bi(
        `${candidates.length} aday değerlendirildi · en yüksek %${best}`,
        `Scored ${candidates.length} candidates · best ${best}%`,
      ),
      { provider, ms: Date.now() - start },
    )
}
export function sweep() {
  const active = db.lost.filter(liveLost)
  for (const l of active) enqueue('lost', l.id, 'tr', true)
  event(
    'sweep',
    bi(
      `Periyodik kontrol · ${active.length} kayıp bildirimi`,
      `Scheduled sweep · ${active.length} lost reports`,
    ),
  )
}
export function matchView(m: (typeof db.matches)[number], lang: Lang): Match {
  const { reasonLang, ...view } = m
  if (!reasonLang || reasonLang === lang) return view
  return {
    ...view,
    reason: trText(
      lang,
      `Görünüm %${m.breakdown.visual}, konum %${m.breakdown.location} ve zaman %${m.breakdown.time} uyumlu.`,
      `Appearance scored ${m.breakdown.visual}%, location ${m.breakdown.location}% and timing ${m.breakdown.time}%.`,
    ),
  }
}
export function visibleMatches(userId: string, staff: boolean) {
  return db.matches.filter((m) => {
    const l = db.lost.find((r) => r.id === m.lostId),
      f = db.found.find((r) => r.id === m.foundId)
    return f && l && (staff || l.ownerId === userId || f.finderId === userId)
  })
}
export function finishMatches(chosen: Match | undefined, f: InternalFound) {
  for (const m of db.matches) {
    if (m === chosen) m.status = 'confirmed'
    else if (m.foundId === f.id || (chosen && m.lostId === chosen.lostId)) m.status = 'dismissed'
  }
  for (const l of db.lost.filter((r) => r.status === 'matched')) {
    if (!db.matches.some((m) => m.lostId === l.id && m.status === 'notified')) l.status = 'open'
  }
}
