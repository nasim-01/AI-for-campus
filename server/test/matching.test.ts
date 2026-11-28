import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { assist } from '../src/assist'
import { analysis, db, personal, seed, now, type InternalFound, type InternalLost } from '../src/data'
import { reset } from '../src/history'
import { compare, enqueue, resetEngine, sweep } from '../src/engine'
import { localized } from '../src/i18n'
import { publicFound, stats, mapPoints } from '../src/stats'
import { claimView } from '../src/claims'
import { event, eventView, notify, notificationView } from '../src/data'
import { bi } from '../src/i18n'
import { conflicts, inferItem } from '../src/tasks'
import { campusDay, completedDemoDay } from '../src/campus-time'

process.env.REFIND_OFFLINE = '1'
test('campus map markers stay on the named building pin for each layer', () => {
  reset()
  const points = mapPoints(60, ['lost', 'found', 'held'], ['eng'], 'tr')
  assert.deepEqual(new Set(points.map((p) => p.kind)), new Set(['lost', 'found', 'held', 'retrace']))
  for (const p of points) {
    const canonical = seed.places.find((v: { id: string }) => v.id === p.placeId)
    assert.equal(p.lat, canonical.lat, p.id)
    assert.equal(p.lng, canonical.lng, p.id)
  }
})
test('morning and afternoon rehearsals use the last complete Istanbul script, even with a different laptop timezone', async () => {
  const originalTZ = process.env.TZ
  try {
    process.env.TZ = 'America/Los_Angeles'
    for (const [instant, expectedDay] of [
      ['2026-11-28T05:00:00Z', '2026-11-27'],
      ['2026-11-28T11:29:59Z', '2026-11-27'],
      ['2026-11-28T11:30:00Z', '2026-11-28'],
      ['2026-11-28T13:45:00Z', '2026-11-28'],
    ]) {
      const current = new Date(instant)
      reset(current)
      const day = personal('u_elif')
      assert.equal(day.demoDate, expectedDay)
      assert.equal(day.demoTimeZone, 'Europe/Istanbul')
      const last = day.signals.filter((s) => s.itemId === 'it_airpods').at(-1)!
      assert.equal(last.at, expectedDay + 'T09:52:00.000Z')
      const times = [
        ...day.signals.map((s) => s.at),
        ...day.trail.flatMap((v) => [v.start, v.end]),
        ...db.found.filter((f) => !f.synthetic).flatMap((f) => [f.foundAt, f.createdAt]),
        ...db.lost.filter((l) => !l.synthetic).flatMap((l) => [l.lastSeenAt!, l.createdAt]),
      ]
      assert.ok(times.every((s) => Date.parse(s) <= current.getTime()))
      const idCard = db.found.find((f) => f.id === 'f_id_card')!
      assert.equal(campusDay(Date.parse(idCard.foundAt)), expectedDay)
      const source = day.items.find((i) => i.id === 'it_airpods')!
      const lost = {
        ...db.lost[0],
        analysis: source,
        lastSeenAt: last.at,
        lastSeenPlaceId: 'library-study',
        likelyPlaceIds: ['library-study'],
      }
      const live = {
        ...idCard,
        analysis: source,
        foundAt: current.toISOString(),
        foundPlaceId: 'library-study',
      }
      assert.ok(compare(lost, live).probability >= 70)
      assert.ok(
        compare(lost, { ...live, foundAt: new Date(Date.parse(last.at) - 60000).toISOString() })
          .probability <= 20,
      )
    }
    assert.equal(
      completedDemoDay(
        { ...seed, found: [...seed.found, { foundAt: '18:00', createdAt: '18:05' }] },
        new Date('2026-11-28T15:03:00Z'),
      ),
      '2026-11-27',
    )
  } finally {
    if (originalTZ === undefined) delete process.env.TZ
    else process.env.TZ = originalTZ
    reset()
  }
})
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
test('offline matching recognizes a porcelain espresso set across languages, without promoting unrelated classroom objects', async () => {
  reset()
  const lost: InternalLost = {
    ...db.lost[0],
    analysis: inferItem(
      'Kahverengi porselen espresso fincanımı Mühendislik Fakültesindeki sınıfta unuttum. Küçük beyaz bir tabağı var.',
      'tr',
    ),
    lastSeenAt: new Date(Date.now() - 15 * 60000).toISOString(),
    lastSeenPlaceId: 'eng',
    likelyPlaceIds: ['eng'],
  }
  const found: InternalFound = {
    ...db.found[0],
    foundPlaceId: 'eng',
    foundAt: now(),
    analysis: analysis({
      title: 'Kırmızı porselen fincan ve tabak',
      subcategory: 'kahve fincanı',
      category: 'other',
      color: 'kırmızı',
      material: 'porselen',
      features: ['küçük tabak'],
      keywords: ['mutfak', 'içecek', 'kahve'],
    }),
  }
  const result = compare(lost, found)
  assert.ok(result.probability >= 70 && result.probability < 80, JSON.stringify(result))
  const english = analysis({
    title: 'Espresso cup',
    category: 'other',
    subcategory: 'coffee cup',
    color: 'red',
    material: 'porcelain',
    publicDescription: 'It comes with a white saucer.',
    keywords: ['demitasse'],
  })
  assert.ok(compare(lost, { ...found, analysis: english }).probability >= 70)
  const sameColor = compare(lost, { ...found, analysis: { ...english, color: 'brown' } })
  assert.ok(sameColor.probability > result.probability)
  for (const wrong of [
    { title: 'Brown porcelain vase', material: 'porcelain', features: ['small white saucer'] },
    { title: 'Brown folding umbrella', material: 'metal', features: ['small white dots'] },
    { title: 'Brown ceramic plate', material: 'porcelain', features: [] },
    { title: 'Clear pencil case', material: 'plastic', features: ['cup-shaped sticker'] },
  ]) {
    const analysisWrong = analysis({
      ...wrong,
      category: 'other',
      color: 'brown',
      keywords: ['Mühendislik', 'sınıfta'],
    })
    assert.ok(compare(lost, { ...found, analysis: analysisWrong }).probability < 50, wrong.title)
  }
  resetEngine()
  db.lost = [{ ...lost, id: 'classroom-lost', ownerId: 'u_elif' }]
  db.found = [{ ...found, id: 'classroom-found', finderId: 'u_can' }]
  enqueue('found', 'classroom-found', 'tr')
  await nextTurn()
  assert.equal(db.matches[0].probability, result.probability)
  assert.match(db.matches[0].reason, /renkler farklı/)
  assert.ok(db.notifications.some((n) => n.userId === 'u_elif' && n.kind === 'match'))
})
test('fixture sweeps and temporally impossible candidates consume no provider calls', async () => {
  reset()
  resetEngine()
  sweep()
  await nextTurn()
  assert.ok(!db.events.some((e) => e.kind === 'provider_fallback'))
  db.events = []
  const found = { ...db.found[0], id: 'previous-day', finderId: 'u_can', foundAt: '2026-01-01T09:00:00Z' }
  db.lost = [
    {
      ...db.lost[0],
      id: 'next-day',
      ownerId: 'u_elif',
      analysis: found.analysis,
      lastSeenAt: '2026-01-02T09:00:00Z',
    },
  ]
  db.found = [found]
  enqueue('found', found.id, 'en')
  await nextTurn()
  assert.ok(db.events.some((e) => e.kind === 'scored' && e.textEn.includes('0 candidates')))
  assert.ok(!db.events.some((e) => e.kind === 'provider_fallback'))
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
