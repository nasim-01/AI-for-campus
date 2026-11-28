import { db, normalize, pname, type InternalLost } from './data'
import { matchView } from './engine'
import { localized, trText, type Lang } from './i18n'
import { publicFound } from './stats'
import { conflicts, inferItem } from './tasks'
import type { AssistResponse, AssistOption, AssistFocus, OwnedItem } from './types'

type Action = 'saved' | 'reports' | 'claims'
type Query = { message: string; action?: Action; selection?: AssistFocus; context?: AssistFocus }
const reportStatus = {
  open: ['Açık', 'Open'],
  matched: ['Eşleşme bulundu', 'Matched'],
  closed: ['Kapalı', 'Closed'],
  returned: ['Teslim edildi', 'Returned'],
}
const statusQuestion =
  /durum|sonuc|guncelleme|bulundu mu|bulunmus mu|eslesme|eslesti|haber var|ne oldu|ilan|bildiri|bildir[dm]|talep|teslim|kodu|kodum|status|update|match|any news|found yet|been found|what happened|reported|report\b|my case|pickup|pick up|claim/
const reportList =
  /ilanlarim|bildirimlerim|bildirdigim esyalar|kayiplarim|ne(?:ler)? kaybettim|kayip listem|my (?:lost )?reports|report history|items i reported|previously reported|reported items|what have i (?:lost|reported)|my lost items/
const savedList = /kayitli esyalar|esyalarimi (?:listele|goster)|envanter|saved items|my inventory|my saved/
const claimList = /taleplerim|teslim talepleri|talebim|my (?:pickup )?claims?\b|my pickup requests?/
export const isFollowup = (s: string) =>
  statusQuestion.test(normalize(s)) ||
  /^(peki|sonra|neden|nereye|nerede|hangisi|o\b|onun|onu|orada|why\b|then\b|where\b|what about|what next|and\b|it\b|that\b|how\b)/.test(
    normalize(s),
  )
const ignored = new Set(
  'nerede durum durumu ilanim kayip bildirimi sinifta unuttum benim olan icin about lost report reported item the any status update what where found have with from'.split(
    ' ',
  ),
)
function rankReports(message: string, rows: InternalLost[]) {
  const text = normalize(message)
  const words = text.split(/[^a-z\d]+/).filter((w) => w.length > 2 && !ignored.has(w))
  const cat = inferItem(message, 'en').category
  return rows
    .filter((r) => !conflicts(message, r.analysis) && (cat === 'other' || r.analysis.category === cat))
    .map((r) => {
      const a = r.analysis
      const terms = new Set(
        normalize(
          [localized(a.title, 'en'), localized(a.title, 'tr'), a.brand, a.model, ...a.keywords].join(' '),
        )
          .split(/[^a-z\d]+/)
          .filter((v) => v.length > 2 && !ignored.has(v)),
      )
      const score = words.reduce(
        (n, w) =>
          n +
          ([...terms].some(
            (t) => t === w || (Math.min(w.length, t.length) >= 4 && (w.startsWith(t) || t.startsWith(w))),
          )
            ? 1
            : 0),
        cat !== 'other' ? 1 : 0,
      )
      return { r, score }
    })
    .filter((v) => v.score > 0)
    .sort((a, b) => b.score - a.score)
}
function base(reply: string): AssistResponse {
  return {
    reply,
    itemId: null,
    matches: [],
    retrace: [],
    suggestLostReport: false,
    lostDraft: null,
    provider: 'account',
  }
}
export function accountReply(
  q: Query,
  userId: string,
  items: OwnedItem[],
  lang: Lang,
  namedSavedId?: string,
): AssistResponse | null {
  const t = (tr: string, en: string) => trText(lang, tr, en),
    text = normalize(q.message)
  const rows = db.lost
    .filter((r) => !r.synthetic && r.ownerId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const options = (rows: InternalLost[]): AssistOption[] =>
    rows.map((r) => ({
      kind: 'report',
      id: r.id,
      title: localized(r.analysis.title, lang),
      status: r.status,
      createdAt: r.createdAt,
    }))
  function claimsFor(foundIds?: Set<string>) {
    return db.claims
      .filter((c) => c.claimantId === userId && (!foundIds || foundIds.has(c.foundId)))
      .flatMap((c) => {
        const f = db.found.find((f) => f.id === c.foundId && !f.synthetic)
        return f
          ? [
              {
                id: c.id,
                foundId: f.id,
                title: localized(f.analysis.title, lang),
                heldAtPlaceId: f.heldAtPlaceId,
                status: c.status,
                pickupCode: c.status === 'approved' ? c.pickupCode : null,
              },
            ]
          : []
      })
  }
  function listReports() {
    return {
      ...base(
        rows.length
          ? t('Durumunu görmek istediğin kayıp ilanını seç.', 'Choose a lost report to see its status.')
          : t('Henüz bir kayıp ilanın yok.', 'You have no lost reports yet.'),
      ),
      options: options(rows),
    }
  }
  if (q.action === 'saved' || (!q.selection && savedList.test(text))) {
    return {
      ...base(
        items.length
          ? t('İzini sürmek istediğin kayıtlı eşyayı seç.', 'Choose a saved item to retrace it.')
          : t('Henüz kayıtlı eşyan yok.', 'You have no saved items yet.'),
      ),
      options: items.map((i) => ({ kind: 'saved', id: i.id, title: localized(i.title, lang) })),
    }
  }
  if (
    q.action === 'reports' ||
    (!q.selection && reportList.test(text) && !statusQuestion.test(text.replace(reportList, '')))
  )
    return listReports()
  const isSpecificClaim = /kodu|kodum|pickup code|pick.up code|teslim kod|nereden al|where.*pick/.test(text)
  if (
    q.action === 'claims' ||
    (!q.selection &&
      ((!q.context && claimList.test(text)) ||
        (isSpecificClaim && !q.context && !rankReports(q.message, rows).length)))
  ) {
    const claims = claimsFor()
    return {
      ...base(
        claims.length
          ? t(
              'Teslim taleplerinin güncel durumu aşağıda.',
              'Here is the current status of your pickup requests.',
            )
          : t('Henüz bir teslim talebin yok.', 'You have no pickup requests yet.'),
      ),
      claims,
    }
  }
  const current = q.selection ?? (isFollowup(q.message) ? q.context : undefined)
  const ranked = rankReports(q.message, rows)
  let report: InternalLost | undefined
  if (q.selection?.kind === 'report') {
    report = rows.find((r) => r.id === q.selection!.id)
    if (!report)
      return base(t('Bu hesapta böyle bir kayıp ilanı bulunamadı.', 'This account has no such lost report.'))
  } else if (q.selection?.kind === 'saved') {
    if (!items.some((i) => i.id === q.selection!.id))
      return base(t('Bu eşya kayıtlı listende bulunamadı.', 'This item is absent from your saved list.'))
    const linked = rows.filter((r) => r.itemId === q.selection!.id)
    if (linked.length > 1)
      return {
        ...base(
          t(
            'Bu eşya için birden fazla ilan var. Birini seç.',
            'This saved item has several reports. Choose one.',
          ),
        ),
        options: options(linked),
      }
    report = linked[0]
  } else if (statusQuestion.test(text) || current?.kind === 'report') {
    if (ranked[0] && ranked[0].score > (ranked[1]?.score ?? 0)) report = ranked[0].r
    else if (current?.kind === 'report') report = rows.find((r) => r.id === current.id)
    else if (current?.kind === 'saved') report = rows.find((r) => r.itemId === current.id)
    if (!report && ranked.length > 1)
      return {
        ...base(t('Hangi kayıp ilanını kastediyorsun?', 'Which lost report do you mean?')),
        options: options(ranked.map((v) => v.r)),
      }
    if (!report && current?.kind === 'saved' && isSpecificClaim) {
      const claims = claimsFor()
      return {
        ...base(
          claims.length
            ? t(
                'Bu kayıtlı eşyanın bağlı bir kayıp ilanı yok. Hesabındaki teslim talepleri aşağıda.',
                'This saved item has no linked lost report. Your account’s pickup requests are shown below.',
              )
            : t('Bu hesapta teslim talebi yok.', 'This account has no pickup requests.'),
        ),
        focus: current,
        claims,
      }
    }
    if (!report && namedSavedId && !ranked.length) return null
    if (!report && (!current || current.kind === 'report')) return listReports()
  }
  if (!report) return null
  const r = report
  const related = db.matches.filter((m) => m.lostId === r.id)
  const matches = related
    .filter((m) => m.status !== 'dismissed')
    .sort((a, b) => b.probability - a.probability)
    .flatMap((m) => {
      const f = db.found.find((f) => f.id === m.foundId && !f.synthetic)
      return f ? [{ ...matchView(m, lang), post: publicFound(f, lang) }] : []
    })
  const claims = claimsFor(new Set(related.map((m) => m.foundId)))
  const latest = claims[0],
    title = localized(r.analysis.title, lang)
  const status = reportStatus[r.status][lang === 'tr' ? 0 : 1]
  let reply = title + ' — ' + status + '.'
  if (latest?.status === 'approved')
    reply += ' ' + t('Teslim yeri: ', 'Pick up at ') + pname(latest.heldAtPlaceId, lang) + '.'
  else if (latest?.status === 'pending_staff')
    reply += ' ' + t('Teslim talebin görevli incelemesinde.', 'Desk staff are reviewing your pickup request.')
  else if (latest?.status === 'rejected')
    reply += ' ' + t('Son teslim talebin reddedildi.', 'Your latest pickup request was declined.')
  else if (r.status === 'open' || r.status === 'matched')
    reply +=
      ' ' +
      (matches.length
        ? t(
            matches.length + ' olası eşleşme var.',
            matches.length === 1 ? 'One possible match.' : matches.length + ' possible matches.',
          )
        : t('Henüz bir eşleşme kaydedilmedi.', 'No match has been recorded yet.'))
  return {
    ...base(reply),
    itemId: r.itemId,
    focus: { kind: 'report', id: r.id },
    matches,
    claims,
    report: {
      id: r.id,
      title,
      status: r.status,
      createdAt: r.createdAt,
      resolvedAt: r.resolvedAt,
      lastSeenPlaceId: r.lastSeenPlaceId,
      lastSeenAt: r.lastSeenAt,
      lastSeenRoom: r.lastSeenRoom ?? null,
      lastSeenFloor: r.lastSeenFloor ?? null,
    },
  }
}
