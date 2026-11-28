import { randomInt } from 'node:crypto'
import { db, now, notify, pname, uid, staffFor, event, type InternalFound } from './data'
import { bi, trText, type Lang } from './i18n'
import { finishMatches } from './engine'
import { judge } from './tasks'
import type { Claim, User } from './types'
export class HttpError extends Error {
  constructor(
    public status: number,
    public tr: string,
    public en: string,
  ) {
    super(en)
  }
}
const conflict = () =>
  new HttpError(
    409,
    'Eşyanın durumu değişti. Lütfen güncelleyin.',
    'This item changed. Refresh its current status.',
  )
function closeReturn(c: Claim, f: InternalFound, lang: Lang) {
  c.status = 'approved'
  c.pickupCode ??= String(randomInt(1000, 10000))
  f.status = 'returned'
  f.returnedTo = c.claimantId
  f.returnedAt = now()
  const match = db.matches
    .filter(
      (m) =>
        m.foundId === f.id &&
        db.lost.some((l) => l.id === m.lostId && l.ownerId === c.claimantId && l.status !== 'returned'),
    )
    .sort((a, b) => b.probability - a.probability)[0]
  const lost = match && db.lost.find((l) => l.id === match.lostId)
  if (lost) {
    lost.status = 'returned'
    lost.resolvedAt = f.returnedAt
  }
  finishMatches(match, f)
  const finder = db.users.find((u) => u.id === f.finderId)
  if (finder) finder.karma += 5
  notify(
    c.claimantId,
    'claim_update',
    bi('Teslim talebin onaylandı', 'Your pickup is approved'),
    bi(
      `${pname(f.heldAtPlaceId, 'tr')} · Teslim kodun: ${c.pickupCode}`,
      `${pname(f.heldAtPlaceId, 'en')} · Your pickup code is ${c.pickupCode}`,
    ),
    { claimId: c.id, foundId: f.id, lostId: lost?.id ?? null },
  )
  notify(
    f.finderId,
    'item_returned',
    bi('Eşya sahibine döndü', 'Item returned'),
    bi('Yardımın için +5 karma kazandın.', 'You earned +5 karma for helping.'),
    { claimId: c.id, foundId: f.id },
  )
}
function reject(c: Claim, f: InternalFound, lang: Lang) {
  if (c.status === 'approved' && f.returnedTo === c.claimantId) {
    const finder = db.users.find((u) => u.id === f.finderId)
    if (finder) finder.karma -= 5
    const m = db.matches.find((x) => x.foundId === f.id && x.status === 'confirmed')
    const l = m && db.lost.find((x) => x.id === m.lostId)
    if (l && m) {
      l.status = 'matched'
      l.resolvedAt = null
      m.status = 'notified'
    }
  }
  f.status = 'open'
  f.returnedAt = null
  f.returnedTo = null
  c.status = 'rejected'
  c.pickupCode = null
  notify(
    c.claimantId,
    'claim_update',
    bi('Teslim talebin reddedildi', 'Pickup request declined'),
    bi(
      'Başka bir eşleşmeyi kontrol edebilir veya danışmayla görüşebilirsin.',
      'Check another match or speak with desk staff.',
    ),
    { foundId: f.id, claimId: c.id },
  )
}
export async function claim(foundId: string, answer: string, user: User, lang: Lang) {
  const revision = db.revision,
    f = db.found.find((f) => f.id === foundId && !f.synthetic)
  if (!f) throw new HttpError(404, 'Eşya bulunamadı.', 'Item not found.')
  const old = db.claims.find((c) => c.foundId === f.id && c.claimantId === user.id && c.status !== 'rejected')
  if (old) return old
  if (f.finderId === user.id)
    throw new HttpError(403, 'Kendi ilanına teslim talebi oluşturamazsın.', 'You cannot claim your own find.')
  if (f.status !== 'open') throw conflict()
  const ai = await judge(f.analysis, answer, lang)
  if (revision !== db.revision || f.status !== 'open') throw conflict()
  const c: Claim = {
    id: uid('c'),
    foundId: f.id,
    claimantId: user.id,
    answer,
    ai,
    status: 'pending_staff',
    staff: null,
    pickupCode: null,
    createdAt: now(),
  }
  db.claims.unshift(c)
  if (f.custody === 'at_desk' || ai.verdict === 'unsure') {
    f.status = 'claim_pending'
    for (const staff of staffFor(f.heldAtPlaceId))
      notify(
        staff.id,
        'claim_update',
        bi('Yeni teslim talebi', 'New pickup request'),
        bi(pname(f.heldAtPlaceId, 'tr'), pname(f.heldAtPlaceId, 'en')),
        { claimId: c.id, foundId: f.id },
      )
  } else if (ai.verdict === 'approve') closeReturn(c, f, lang)
  else reject(c, f, lang)
  const verdictTr = { approve: 'uyumlu', reject: 'uyuşmuyor', unsure: 'belirsiz' }[ai.verdict]
  const statusTr = { approved: 'onaylandı', rejected: 'reddedildi', pending_staff: 'görevli incelemesinde' }[
    c.status
  ]
  event(
    'claim_judged',
    bi(`Sahiplik kontrolü · ${verdictTr} · ${statusTr}`, `Ownership check · ${ai.verdict} · ${c.status}`),
    { provider: ai.provider },
  )
  return c
}
export function decision(c: Claim, action: 'approved' | 'rejected', note: string, staff: User, lang: Lang) {
  const f = db.found.find((f) => f.id === c.foundId)!
  if (c.staff) {
    if (c.status === action) return c
    throw conflict()
  }
  if (f.status === 'returned' && f.returnedTo !== c.claimantId) throw conflict()
  if (db.claims.some((x) => x !== c && x.foundId === f.id && x.status === 'pending_staff')) throw conflict()
  if (c.status !== action) {
    if (action === 'approved') closeReturn(c, f, lang)
    else reject(c, f, lang)
  }
  c.staff = { decision: action, by: staff.id, at: now(), note }
  event(
    'staff_decision',
    bi(
      `Görevli kararı · ${action === 'approved' ? 'onaylandı' : 'reddedildi'}`,
      `Staff decision · ${action}`,
    ),
  )
  return c
}
export function claimView(c: Claim, staff: boolean, lang: Lang) {
  if (staff)
    return c.ai.provider === 'fallback'
      ? {
          ...c,
          ai: {
            ...c.ai,
            reason: trText(
              lang,
              'Görevli, sahiplik bilgisini kontrol edecek.',
              'Desk staff will verify the ownership detail.',
            ),
          },
        }
      : c
  // Claim feedback must never act as an oracle for the actual verification detail.
  return {
    ...c,
    ai: { ...c.ai, reason: trText(lang, 'Sahiplik bilgisi değerlendirildi.', 'Ownership details reviewed.') },
  }
}
