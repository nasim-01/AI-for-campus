import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile, readdir } from 'node:fs/promises'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

// Exercise two student sessions and the desk against a disposable server.
// No model quota, live presentation data or camera is needed.
test(
  'classroom recovery carries evidence, notifications and approval across roles',
  { timeout: 30000 },
  async (t) => {
    const socket = net.createServer()
    socket.listen(0, '127.0.0.1')
    await once(socket, 'listening')
    const port = socket.address().port
    await new Promise((resolve) => socket.close(resolve))
    const uploads = await mkdtemp(path.join(os.tmpdir(), 'refind-rehearsal-'))
    const priorUpload = 'f_9ade23fb-7154-4daf-86f2-cdd2f38c57fe.png'
    await writeFile(path.join(uploads, priorUpload), 'previous demo')
    const server = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      env: { ...process.env, PORT: String(port), REFIND_OFFLINE: '1', REFIND_UPLOAD_DIR: uploads },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    let output = ''
    server.stdout.on('data', (chunk) => {
      output += chunk
    })
    server.stderr.on('data', (chunk) => {
      output += chunk
    })
    t.after(async () => {
      if (server.exitCode === null && server.signalCode === null) {
        const exited = once(server, 'exit')
        server.kill()
        await exited
      }
      await rm(uploads, { recursive: true, force: true })
    })
    const base = 'http://127.0.0.1:' + port + '/api'
    const owner = 'u_elif',
      finder = 'u_can',
      desk = 'u_ayse'
    async function send(route, user = owner, body, lang = 'tr') {
      return fetch(base + route, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'x-user-id': user, 'Accept-Language': lang, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    }
    async function api(...args) {
      const res = await send(...args)
      const body = await res.json()
      assert.ok(res.ok, args[0] + ' HTTP ' + res.status + ' ' + JSON.stringify(body))
      return body
    }
    for (let i = 0; i < 80; i++) {
      if (server.exitCode !== null) assert.fail('Server exited: ' + output)
      if (
        await send('/health')
          .then((r) => r.ok)
          .catch(() => false)
      )
        break
      await delay(100)
    }
    const orphan = await fetch('http://127.0.0.1:' + port + '/uploads/' + priorUpload)
    assert.equal(orphan.status, 404, 'Only photos attached to active demo records are served')
    const before = (await api('/stats', desk)).kpis
    assert.ok(before.foundTotal > 50, 'Seeded campus history feeds the dashboard')
    const trail = await api('/demo/personal/' + owner)
    assert.ok(trail.signals.some((s) => s.kind === 'bluetooth'))
    assert.ok(trail.signals.some((s) => s.kind === 'card_swipe'))
    const assist = await api('/assist', owner, {
      message: 'AirPods kulaklığımı kaybettim',
      ...trail,
    })
    assert.ok(assist.reply && assist.retrace.some((r) => r.placeId === 'library-study'))
    const secret = 'Sapın altında iki küçük yıldız'
    const item = {
      title: 'Mavi çelik matara',
      category: 'bottle',
      subcategory: 'matara',
      color: 'mavi',
      material: 'çelik',
      publicDescription: 'Mavi çelik matara.',
      keywords: ['mavi', 'çelik', 'matara'],
      features: ['metal sap'],
    }
    const referencePng =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT1AAAAAASUVORK5CYII='
    const lastSeenAt = new Date(Date.now() - 900000).toISOString()
    const { report } = await api('/lost', owner, {
      itemId: null,
      analysis: item,
      imageBase64: referencePng,
      mediaType: 'image/png',
      metadata: { capturedAt: '2018-01-01T07:00:00Z', nearestPlaceId: 'sports' },
      lastSeenPlaceId: 'eng',
      lastSeenFloor: 1,
      lastSeenRoom: 'B-204',
      likelyPlaceIds: ['eng'],
      lastSeenAt,
    })
    assert.equal(report.hasReferencePhoto, true)
    const storedReport = (await api('/lost', owner)).find((entry) => entry.id === report.id)
    assert.equal(storedReport.lastSeenFloor, 1)
    assert.equal(storedReport.lastSeenRoom, 'B-204')
    assert.equal(storedReport.hasReferencePhoto, true)
    assert.equal(storedReport.lastSeenAt, lastSeenAt)
    assert.equal(storedReport.lastSeenPlaceId, 'eng')
    assert.ok(!JSON.stringify(storedReport).includes(referencePng))
    const referenceRoute = '/lost/' + report.id + '/reference'
    assert.deepEqual(await api(referenceRoute, owner), { imageBase64: referencePng, mediaType: 'image/png' })
    for (const outsider of [finder, desk, 'u_murat'])
      assert.equal((await send(referenceRoute, outsider)).status, 404)
    assert.equal((await fetch(base + referenceRoute)).status, 403)
    assert.equal((await fetch('http://127.0.0.1:' + port + '/uploads/' + report.id + '.png')).status, 404)
    assert.equal(
      (
        await send('/lost', owner, {
          analysis: item,
          imageBase64: 'bm90IGFuIGltYWdl',
          mediaType: 'image/jpeg',
        })
      ).status,
      400,
    )
    const capturedAt = new Date().toISOString()
    const { post } = await api('/found', finder, {
      analysis: { ...item, secretDetail: secret, secretQuestion: 'Sapın altında ne var?' },
      metadata: {
        source: 'manual',
        capturedAt,
        room: 'B-204',
        floorEstimate: 1,
        nearestPlaceId: 'eng',
      },
      foundPlaceId: 'eng',
      heldAtPlaceId: 'security',
      foundAt: capturedAt,
      heldNote: '',
    })
    assert.equal(post.metadata.room, 'B-204')
    assert.ok(!JSON.stringify(await api('/found/' + post.id)).includes(secret))
    let match
    for (let i = 0; !match && i < 40; i++) {
      match = (await api('/matches?lostId=' + report.id)).find((m) => m.foundId === post.id)
      if (!match) await delay(100)
    }
    assert.ok(match?.probability >= 70, 'The owner sees an actionable match')
    assert.deepEqual(Object.keys(match.breakdown).sort(), ['attributes', 'location', 'time', 'visual'])
    assert.ok((await api('/notifications')).some((n) => n.kind === 'match' && n.foundId === post.id))
    const claim = await api('/claims', owner, { foundId: post.id, answer: secret })
    assert.equal(claim.status, 'pending_staff')
    const pending = await api('/assist', owner, { message: 'Mataramın durumu nedir?' })
    assert.equal(pending.report.id, report.id)
    assert.equal(pending.claims[0].status, 'pending_staff')
    assert.equal(pending.claims[0].pickupCode, null)
    assert.ok(
      !(await send('/claims/' + claim.id + '/decision', owner, { decision: 'approved', note: '' })).ok,
    )
    const queue = await api('/claims?status=pending_staff', desk)
    assert.ok(queue.some((c) => c.id === claim.id))
    await api('/claims/' + claim.id + '/decision', desk, {
      decision: 'approved',
      note: 'Teslim masasında doğrulandı.',
    })
    const settled = (await api('/claims', owner)).find((c) => c.id === claim.id)
    assert.match(settled.pickupCode, /^\d{4}$/)
    assert.equal((await api('/found/' + post.id)).status, 'returned')
    assert.equal((await api('/stats', desk)).kpis.returnedTotal, before.returnedTotal + 1)
    assert.equal((await api('/stats', desk)).kpis.lostTotal, before.lostTotal + 1)
    const insights = await api('/stats/insights', desk, undefined, 'en')
    assert.ok(insights.insights.length >= 3)
    const quick = await api('/lost', owner, {
      text: 'Kahverengi porselen kahve fincanımı sınıfta unuttum.',
      category: 'other',
      lastSeenPlaceId: 'eng',
      lastSeenFloor: 1,
      lastSeenRoom: 'B-210',
    })
    assert.equal(quick.report.analysis.color, 'kahverengi')
    assert.equal(quick.report.lastSeenRoom, 'B-210')
    const mine = await api('/assist', owner, { message: 'Show my lost reports' }, 'en')
    assert.deepEqual(new Set(mine.options.map((o) => o.id)), new Set([quick.report.id, report.id]))
    const picked = await api('/assist', owner, { message: 'the second one', choices: mine.options }, 'en')
    assert.equal(picked.report.id, report.id)
    assert.equal(picked.report.status, 'returned')
    const pickup = await api(
      '/assist',
      owner,
      { message: 'Where do I pick it up?', context: picked.focus },
      'en',
    )
    assert.equal(pickup.claims[0].pickupCode, settled.pickupCode)
    assert.equal(pickup.claims[0].heldAtPlaceId, 'security')
    assert.ok(!JSON.stringify(pickup).includes(secret))
    const stranger = await api(
      '/assist',
      finder,
      { message: 'What is the pickup code?', selection: picked.focus },
      'en',
    )
    assert.equal(stranger.report, undefined)
    assert.ok(!JSON.stringify(stranger).includes(settled.pickupCode))
    const saved = await api('/assist', owner, { ...trail, message: 'Kayıtlı eşyalarımı göster' })
    assert.ok(saved.options.some((o) => o.id === 'it_airpods' && o.kind === 'saved'))
    const chosen = await api('/assist', owner, {
      ...trail,
      message: 'Bunu nerede aramalıyım?',
      selection: { kind: 'saved', id: 'it_airpods' },
    })
    assert.equal(chosen.itemId, 'it_airpods')
    assert.equal(chosen.retrace[0].placeId, 'library-study')
    const next = await api('/assist', owner, { ...trail, message: 'Peki sonra?', context: chosen.focus })
    assert.equal(next.itemId, 'it_airpods')
    await api('/dev/reset', 'u_murat', {})
    assert.equal((await send(referenceRoute, owner)).status, 404)
    assert.ok(!(await readdir(uploads)).some((name) => name.startsWith(report.id)))
  },
)
