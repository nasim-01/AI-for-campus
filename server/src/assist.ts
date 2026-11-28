import { z } from 'zod'
import { campusZone } from './campus-time'
import { accountReply, isFollowup } from './account-assist'
import {
  analysis,
  analysisSchema,
  db,
  normalize,
  now,
  place,
  pname,
  type InternalLost,
  type InternalFound,
  type Personal,
} from './data'
import { compare, compatible, matchView } from './engine'
import { publicFound } from './stats'
import { compact, conflicts, inferItem, language, task } from './tasks'
import { localized, trText, type Lang } from './i18n'
import type { AssistResponse, ItemAnalysis, OwnedItem, RetraceGuess, TrailVisit, Match } from './types'
const ts = z.iso.datetime({ offset: true })
const placeId = z.string().refine((s) => !!place(s))
const message = z.string().trim().min(1).max(3000)
const focus = z.object({ kind: z.enum(['saved', 'report']), id: z.string().max(100) })
export const assistBody = z.object({
  message,
  action: z.enum(['saved', 'reports', 'claims']).optional(),
  selection: focus.optional(),
  context: focus.optional(),
  choices: z.array(focus).max(100).optional(),
  items: z
    .array(analysisSchema.extend({ id: z.string().max(100), photoUrl: z.string().nullable().optional() }))
    .max(100)
    .default([]),
  trail: z
    .array(
      z.object({
        placeId,
        start: ts,
        end: ts,
        floor: z.number().int().min(0).max(100).optional(),
        note: z.string().max(600).optional(),
      }),
    )
    .max(500)
    .default([]),
  signals: z
    .array(
      z.object({
        itemId: z.string(),
        at: ts,
        placeId,
        kind: z.enum(['bluetooth', 'card_swipe', 'photo_checkin', 'manual']),
        text: z.string().max(600),
      }),
    )
    .max(500)
    .default([]),
  history: z.array(z.unknown()).max(50).optional(),
})
const aliases: Record<string, string[]> = {
  id_card: [
    'kimlik',
    'kimlig',
    'ogrenci kart',
    'ogrenci kimli',
    'student id',
    'student card',
    'id card',
    'kimli',
    'kartim',
  ],
  bottle: ['termos', 'matara', 'bottle', 'sise'],
  keys: ['anahtar', 'keys'],
  bag: ['canta', 'backpack'],
  wallet: ['cuzdan', 'wallet'],
  electronics: [],
  book: ['kitap', 'book'],
  clothing: ['kapuson', 'mont'],
  stationery: ['kalem'],
}
function guess(text: string, items: OwnedItem[]) {
  const s = normalize(text),
    words = s.split(/[^a-z\d]+/).filter(Boolean)
  const category = inferItem(text, 'en').category
  const ranked = items
    .filter((item) => (category === 'other' || item.category === category) && !conflicts(text, item))
    .map((item) => {
      const terms = [...item.keywords, ...item.title.split(/\s+/), item.brand ?? '', item.model ?? ''].filter(
        (w) => w.length > 1,
      )
      let score = 0
      for (const w of new Set(terms.map(normalize)))
        if (words.some((t) => t === w || (w.length >= 4 && t.startsWith(w)))) score += Math.min(8, w.length)
      if (aliases[item.category]?.some((a) => s.includes(a))) score += 9
      return { item, score }
    })
    .sort((a, b) => b.score - a.score)
  return ranked[0]?.score ? ranked[0].item : null
}
const clock = (s: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: campusZone,
    hour12: false,
  }).format(new Date(s))
function evidence(itemId: string | null, p: Personal, lang: Lang) {
  if (!itemId) return { sig: undefined, picks: [] as RetraceGuess[] }
  const sig = p.signals
    .filter((s) => s.itemId === itemId)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]
  const visits = [...p.trail].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  const after = sig
    ? visits.filter((v) => Date.parse(v.end) >= Date.parse(sig.at) && v.placeId !== sig.placeId)
    : visits
  const dwell = (v: TrailVisit) => (Date.parse(v.end) - Date.parse(v.start)) / 60000
  const longest = [...after].sort((a, b) => dwell(b) - dwell(a))[0]
  const picks: RetraceGuess[] = []
  function add(id: string, floor: number | undefined, reason: string) {
    if (!picks.some((p) => p.placeId === id) && picks.length < 3)
      picks.push({ placeId: id, probability: 0, reason, ...(floor != null && { floor }) })
  }
  if (sig) {
    const visit = visits.find(
      (v) =>
        v.placeId === sig.placeId &&
        Date.parse(v.start) <= Date.parse(sig.at) &&
        Date.parse(v.end) >= Date.parse(sig.at),
    )
    const time = clock(sig.at, lang)
    add(
      sig.placeId,
      visit?.floor,
      trText(
        lang,
        `Eşyana ait son sinyal saat ${time}’de buradaydı.`,
        `Your item's last signal was here at ${time}.`,
      ),
    )
  }
  if (longest)
    add(
      longest.placeId,
      longest.floor,
      trText(
        lang,
        `Burada ${Math.round(dwell(longest))} dakika geçirdin.`,
        `You spent ${Math.round(dwell(longest))} minutes here.`,
      ),
    )
  for (const v of after)
    add(
      v.placeId,
      v.floor,
      trText(
        lang,
        `Saat ${clock(v.start, lang)}’te buraya geldin.`,
        `You visited here at ${clock(v.start, lang)}.`,
      ),
    )
  const percentages = picks.length === 3 ? [60, 25, 15] : picks.length === 2 ? [70, 30] : [100]
  picks.forEach((p, i) => (p.probability = percentages[i]))
  return { sig, picks }
}
const answerSchema = z.object({
  itemId: z.string().nullable(),
  reply: z.string().max(800),
  retrace: z
    .array(
      z.object({
        placeId: z.string(),
        probability: z.number().min(0).max(100),
        floor: z.number().int().nonnegative().optional(),
        reason: z.string().max(500),
      }),
    )
    .max(3),
})
export async function assist(raw: unknown, userId: string, lang: Lang): Promise<AssistResponse> {
  const body = assistBody.parse(raw)
  const personal: Personal = {
    items: body.items.map((i) => ({ ...analysis(i), id: i.id, photoUrl: null })),
    trail: body.trail,
    signals: body.signals,
  }
  if (!body.selection && body.choices?.length) {
    const s = normalize(body.message).trim()
    const options = body.choices.filter((v) =>
      v.kind === 'saved'
        ? personal.items.some((i) => i.id === v.id)
        : db.lost.some((r) => !r.synthetic && r.ownerId === userId && r.id === v.id),
    )
    const ordinal = /^(?:(?:the|number|no)\s+)?(\d+)(?:[.])?(?:\s|$)/.exec(s)
    const idx = ordinal
      ? Number(ordinal[1]) - 1
      : /^(?:the )?(first|ilk|birinci)/.test(s)
        ? 0
        : /^(?:the )?(second|ikinci)/.test(s)
          ? 1
          : /^(?:the )?(third|ucuncu)/.test(s)
            ? 2
            : /^(?:the )?(last|sonuncu)/.test(s)
              ? options.length - 1
              : -1
    const titled = options
      .map((v) => ({
        ...v,
        title:
          v.kind === 'saved'
            ? personal.items.find((i) => i.id === v.id)!.title
            : db.lost.find((r) => r.id === v.id)!.analysis.title,
      }))
      .filter((v) =>
        [v.title, localized(v.title, 'tr'), localized(v.title, 'en')].some((n) => normalize(n) === s),
      )
    if (options[idx]) body.selection = options[idx]
    else if (titled.length === 1) body.selection = { kind: titled[0].kind, id: titled[0].id }
  }
  const named = guess(body.message, personal.items)
  const context =
    body.context?.kind === 'report' &&
    named &&
    db.lost.some((r) => r.ownerId === userId && r.id === body.context!.id && r.itemId !== named.id)
      ? undefined
      : body.context
  const account = accountReply({ ...body, context }, userId, personal.items, lang, named?.id)
  if (account) return account
  const chosen =
    body.selection?.kind === 'saved' ? personal.items.find((i) => i.id === body.selection!.id) : undefined
  const previous =
    context?.kind === 'saved' && isFollowup(body.message)
      ? personal.items.find((i) => i.id === context.id)
      : undefined
  const initial = chosen ?? named ?? previous ?? null
  const draft = initial ?? inferItem(body.message, lang)
  function prepare(a: ItemAnalysis, id: string | null) {
    const ev = evidence(id, personal, lang),
      existing = id
        ? db.lost.find(
            (l) =>
              l.ownerId === userId &&
              l.itemId === id &&
              !l.synthetic &&
              ['open', 'matched'].includes(l.status),
          )
        : undefined
    const target: InternalLost = {
      id: existing?.id ?? 'assist',
      analysis: a,
      ownerId: userId,
      itemId: id,
      lastSeenAt: ev.sig?.at ?? existing?.lastSeenAt ?? null,
      lastSeenPlaceId: ev.sig?.placeId ?? existing?.lastSeenPlaceId ?? null,
      likelyPlaceIds: ev.picks.length ? ev.picks.map((r) => r.placeId) : (existing?.likelyPlaceIds ?? []),
      status: 'open',
      createdAt: now(),
      resolvedAt: null,
    }
    const available = db.found
      .filter(
        (f) => !f.synthetic && f.status === 'open' && f.finderId !== userId && compatible(a, f.analysis),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 25)
    const matches = available
      .map((f) => {
        const stored =
          existing &&
          db.matches.find((m) => m.lostId === existing.id && m.foundId === f.id && m.status !== 'dismissed')
        const computed = compare(target, f, stored?.breakdown.visual)
        const m: Match = {
          id: stored?.id ?? 'assist_' + f.id,
          lostId: target.id,
          foundId: f.id,
          ...computed,
          createdAt: stored?.createdAt ?? now(),
          status: stored?.status ?? 'suggested',
          reason: stored
            ? matchView(stored, lang).reason
            : computed.probability >= 80
              ? trText(
                  lang,
                  'Eşyanın görünümü, bulunduğu yer ve saat örtüşüyor.',
                  'Its appearance, location and timing agree.',
                )
              : trText(
                  lang,
                  'Bazı özellikler eşyanın tanımıyla örtüşüyor.',
                  'Some features agree with your description.',
                ),
        }
        return { ...m, post: publicFound(f, lang) }
      })
      .filter((m) => m.probability >= 50)
      .sort((a, b) => b.probability - a.probability)
    return { ev, matches, target, available }
  }
  let id = initial?.id ?? null,
    selected: ItemAnalysis = draft,
    prepared = prepare(draft, id)
  const { ev, matches, available } = prepared
  const minimal = (f: InternalFound) => ({
    id: f.id,
    ...compact(f.analysis),
    place: pname(f.foundPlaceId, lang),
    foundAt: f.foundAt,
  })
  const response = await task(
    'assist',
    answerSchema,
    `You help a student retrace a lost item at Pamukkale University. Identify which of their items they mean; itemId must be a provided ID or null. Use the ranked matches already scored by the server. If the best match is at least 80, briefly explain where it is held and return empty retrace. Otherwise propose up to 3 visited places, ranked by last item-specific signal, visit duration and sequence. Use only places, floors, and times supported by the evidence. Do not treat a signal for another item as evidence for this one. Use the last signal place first when it directly indicates possession. Probabilities for retrace should sum to 100. No guessed personal details. Return {"itemId":null,"reply":"at most 3 short sentences","retrace":[{"placeId":"known id","probability":60,"reason":"brief evidence","floor":2}]}. ${language(lang)}`,
    {
      message: body.message,
      history: body.history?.slice(-6),
      now: now(),
      items: personal.items.map((i) => ({ id: i.id, ...compact(i) })),
      guessedItemId: id,
      visits: id ? personal.trail.map((v) => ({ ...v, place: pname(v.placeId, lang) })) : [],
      signals: id
        ? personal.signals
            .filter((s) => s.itemId === id)
            .map((s) => ({ ...s, place: pname(s.placeId, lang) }))
        : [],
      found: available.map(minimal),
      matches: matches.slice(0, 5).map((m) => ({
        id: m.foundId,
        p: m.probability,
        heldAt: pname(m.post.heldAtPlaceId, lang),
        reason: m.reason,
      })),
      retraceEvidence: ev.picks,
    },
  )
  const selectedByModel = response?.data.itemId
    ? personal.items.find(
        (i) =>
          i.id === response.data.itemId &&
          (draft.category === 'other' || i.category === draft.category) &&
          !conflicts(body.message, i),
      )
    : undefined
  if (!chosen && !previous && selectedByModel && selectedByModel.id !== id) {
    id = selectedByModel.id
    selected = selectedByModel
    prepared = prepare(selected, id)
  }
  const strong = !!prepared.matches[0] && prepared.matches[0].probability >= 80,
    top = prepared.matches[0]
  let retrace = strong ? [] : prepared.ev.picks
  if (id && !strong && response?.data.retrace.length && selectedByModel?.id === initial?.id) {
    const seen = new Set(personal.trail.map((v) => v.placeId))
    if (prepared.ev.sig) seen.add(prepared.ev.sig.placeId)
    const used = new Set<string>()
    const selectedRows = response.data.retrace
      .filter((r) => {
        if (!seen.has(r.placeId) || used.has(r.placeId)) return false
        used.add(r.placeId)
        return true
      })
      .sort((a, b) => b.probability - a.probability)
    const sum = selectedRows.reduce((s, r) => s + r.probability, 0)
    if (
      selectedRows.length &&
      sum > 0 &&
      (!prepared.ev.sig || selectedRows[0].placeId === prepared.ev.sig.placeId)
    ) {
      retrace = selectedRows.map((r) => {
        const floor = personal.trail.find((v) => v.placeId === r.placeId)?.floor
        return {
          placeId: r.placeId,
          reason: r.reason,
          probability: Math.round((r.probability * 100) / sum),
          ...(floor != null && { floor }),
        }
      })
      retrace[0].probability += 100 - retrace.reduce((s, r) => s + r.probability, 0)
    }
  }
  const reply = strong
    ? trText(
        lang,
        `Eşleşme puanı ${top.probability}: eşyan bu olabilir. ${pname(top.post.heldAtPlaceId, lang)} üzerinden teslim talebi oluşturabilirsin.`,
        `Match score ${top.probability}: this may be your item. You can request pickup at ${pname(top.post.heldAtPlaceId, lang)}.`,
      )
    : retrace.length
      ? trText(
          lang,
          `Önce ${pname(retrace[0].placeId, lang)} konumuna bak. ${retrace[0].reason}`,
          `Start at ${pname(retrace[0].placeId, lang)}. ${retrace[0].reason}`,
        )
      : trText(
          lang,
          'Henüz güçlü bir eşleşme yok. Kayıp bildirimi oluşturursan yeni bulunan eşyaları kontrol ederiz.',
          'There is no strong match yet. File a lost report to check new finds automatically.',
        )
  const modelAgrees =
    response?.data.itemId === (initial?.id ?? null) &&
    !!response?.data.reply &&
    (strong || !prepared.ev.sig || response.data.retrace[0]?.placeId === prepared.ev.sig.placeId)
  return {
    reply: modelAgrees ? response!.data.reply : reply,
    itemId: id,
    ...(id && { focus: { kind: 'saved' as const, id } }),
    matches: prepared.matches,
    retrace,
    suggestLostReport: !strong,
    lostDraft: strong ? null : localized(analysis(selected), lang),
    provider: response?.provider ?? 'fallback',
  }
}
