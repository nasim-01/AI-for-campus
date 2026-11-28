import test from 'node:test'
import assert from 'node:assert/strict'
import { assist } from '../src/assist'
import { analysis, db, personal, seed, now, type InternalFound, type InternalLost } from '../src/data'
import { reset } from '../src/history'
import { compare } from '../src/engine'
import { localized } from '../src/i18n'
import { publicFound, stats } from '../src/stats'
import { claimView } from '../src/claims'
import { event, eventView, notify, notificationView } from '../src/data'
import { bi } from '../src/i18n'
import { conflicts, inferItem } from '../src/tasks'

process.env.REFIND_OFFLINE = '1'
test('an explicitly different bottle stays independent of the saved item and its signals', async () => {
  reset()
  const p = localized(personal('u_elif'), 'tr')
  const message = 'Mavi matarımı bugün sınıfta unuttum. Üzerinde sarı bir çıkartma var.'
  const r = await assist({ ...p, message }, 'u_elif', 'tr')
  assert.equal(r.itemId, null)
  assert.equal(r.lostDraft?.category, 'bottle')
  assert.equal(r.lostDraft?.color, 'mavi')
  assert.ok(r.lostDraft?.features.some((f) => f.includes('sarı bir çıkartma')))
  assert.deepEqual(r.retrace, [])
  assert.equal(r.suggestLostReport, true)
  const airpods = p.items.find((i) => i.id === 'it_airpods')!
  assert.equal(conflicts('AirPods 3 kutumu bulamıyorum', airpods), true)
  assert.equal(conflicts('AirPods kulaklığımı kaybettim', airpods), false)
})
test('public ID evidence and private last-signal retrace both work without providers', async () => {
  reset()
  for (const lang of ['en', 'tr'] as const) {
    const p = localized(personal('u_elif'), lang)
    const id = await assist(
      { ...p, message: lang === 'tr' ? 'Öğrenci kimliğimi kaybettim' : 'I cannot find my student ID' },
      'u_elif',
      lang,
    )
    assert.equal(id.itemId, 'it_id')
    assert.equal(id.matches[0].foundId, 'f_id_card')
    assert.ok(id.matches[0].probability >= 80)
    assert.equal(id.suggestLostReport, false)
    assert.deepEqual(id.retrace, [])
    assert.ok(!JSON.stringify(id.matches[0].post).includes('secretDetail'))
    const buds = await assist(
      { ...p, message: lang === 'tr' ? 'AirPods kulaklığımı kaybettim' : 'Where are my AirPods?' },
      'u_elif',
      lang,
    )
    assert.equal(buds.itemId, 'it_airpods')
    assert.equal(buds.retrace[0].placeId, 'library-study')
    assert.equal(buds.retrace[0].floor, 2)
    assert.ok(buds.matches.every((m) => m.probability < 80))
  }
})
test('different descriptions of the classroom bottle notify, but impossible timing caps the score', () => {
  reset()
  const l: InternalLost = {
    ...db.lost[0],
    analysis: inferItem('Mavi matarımı sınıfta unuttum. Üzerinde sarı bir çıkartma var.', 'tr'),
    lastSeenPlaceId: 'eng',
    likelyPlaceIds: ['eng'],
    lastSeenAt: new Date(Date.now() - 600000).toISOString(),
  }
  const f: InternalFound = {
    ...db.found[0],
    analysis: analysis({
      title: 'Blue steel bottle next to the lectern',
      category: 'bottle',
      color: 'blue',
      keywords: ['canteen', 'stainless', 'steel', 'container'],
      features: ['small yellow decal'],
    }),
    foundAt: now(),
    foundPlaceId: 'eng',
  }
  assert.ok(compare(l, f).probability >= 70)
  assert.ok(compare(l, { ...f, foundAt: new Date(Date.now() - 3600000).toISOString() }).probability <= 20)
})
test('regenerating the history reproduces the reporting series and public records', () => {
  reset()
  const a = stats(60, 'tr'),
    first = db.found.filter((f) => f.synthetic)
  assert.ok(first.length > 50)
  assert.ok(a.kpis.heldNow > 0 && a.kpis.aiAutoMatchShare > 0)
  assert.equal(db.found.filter((f) => !f.synthetic).length, seed.found.length)
  reset()
  assert.deepEqual(stats(60, 'tr'), a)
  assert.deepEqual(
    db.found.filter((f) => f.synthetic),
    first,
  )
})
test('identity text and unredacted photos stay private on every public listing', () => {
  reset()
  const card: InternalFound = {
    ...db.found[0],
    photoUrl: '/uploads/private.jpg',
    analysis: analysis({
      category: 'id_card',
      title: 'PAÜ öğrenci kartı Ahmet Yılmaz',
      color: 'blue',
      visibleText: ['Pamukkale Üniversitesi', 'Ahmet Yılmaz', '2026123456'],
      publicDescription: 'Student ID Ahmet Yılmaz (2026123456)',
      features: ['Ahmet Yılmaz'],
      secretDetail: 'Bir sarı kedi çizimi',
      secretQuestion: 'Arkasında hangi işaret var?',
    }),
  }
  for (const lang of ['tr', 'en'] as const) {
    const pub = publicFound(card, lang),
      data = JSON.stringify(pub)
    assert.equal(pub.photoUrl, null)
    for (const hidden of ['secretDetail', 'secretQuestion', 'Ahmet', 'Yılmaz', '2026123456', 'sarı kedi'])
      assert.ok(!data.includes(hidden))
    assert.ok(data.includes('A*** Y***'))
  }
  const nonId = {
    ...db.found.find((f) => f.analysis.category === 'electronics')!,
    photoUrl: '/uploads/example.jpg',
  }
  assert.equal(publicFound(nonId, 'en').photoUrl, null)
  assert.equal(
    publicFound({ ...nonId, analysis: { ...nonId.analysis, secretDetail: null } }, 'en').photoUrl,
    '/uploads/example.jpg',
  )
})
test('notifications, staff fallback verdicts and engine events render in the reader’s language', () => {
  reset()
  notify('u_elif', 'match', bi('Olası eşleşme', 'Possible match'), bi('Kütüphane', 'Library'))
  event('sweep', bi('Tarama', 'Sweep'))
  assert.equal(notificationView(db.notifications[0], 'en').title, 'Possible match')
  assert.equal(notificationView(db.notifications[0], 'tr').body, 'Kütüphane')
  assert.equal(eventView(db.events[0], 'en').text, 'Sweep')
  const c = {
    id: 'c',
    foundId: 'f',
    claimantId: 'u_elif',
    answer: 'A cat',
    staff: null,
    status: 'pending_staff' as const,
    pickupCode: null,
    createdAt: now(),
    ai: {
      verdict: 'unsure' as const,
      confidence: 0,
      reason: 'Desk staff will verify the ownership detail.',
      provider: 'fallback',
    },
  }
  assert.equal(claimView(c, true, 'tr').ai.reason, 'Görevli, sahiplik bilgisini kontrol edecek.')
  assert.equal(claimView(c, true, 'tr').answer, 'A cat')
})
