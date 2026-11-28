import assert from 'node:assert/strict'
import test from 'node:test'
import { getProviderConfig, setProviderConfig } from '../src/ai'
import type { ItemAnalysis } from '../src/types'
import { metadata } from '../src/data'
import { analyze, inferItem } from '../src/tasks'

test('photo analysis keeps belongings separate and withholds a shared image', async (t) => {
  const original = getProviderConfig().providers
  const offline = process.env.REFIND_OFFLINE
  delete process.env.REFIND_OFFLINE
  t.after(() => {
    setProviderConfig(original)
    if (offline !== undefined) process.env.REFIND_OFFLINE = offline
  })
  setProviderConfig(original.map((p) => ({ ...p, enabled: p.id === 'groq', apiKey: 'test-only-key' })))
  const bottle = {
    ...inferItem('blue bottle', 'en'),
    features: ['carry loop'],
    secretDetail: 'two dents inside cap',
    secretQuestion: 'What is inside the cap?',
  }
  const keys = {
    ...inferItem('silver keys', 'en'),
    features: ['brass ring'],
    secretDetail: 'nick on third tooth',
    secretQuestion: 'Which tooth has a nick?',
  }
  let objects: ItemAnalysis[] = [bottle, keys]
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_url: string, req: RequestInit) => {
    const body = JSON.parse(String(req.body))
    assert.equal(body.max_tokens, 5000)
    assert.match(body.messages[0].content, /incidental background clutter/)
    calls++
    return Response.json({
      model: 'fixture',
      choices: [{ message: { content: JSON.stringify({ items: objects, publicPhotoSafe: true }) } }],
    })
  })
  const input = { image: { base64: 'AA==', mime: 'image/png' } }
  const result = await analyze(input, metadata(), 'en')
  assert.deepEqual(
    result?.items.map((i) => [i.title, i.features, i.secretDetail]),
    [
      [bottle.title, bottle.features, bottle.secretDetail],
      [keys.title, keys.features, keys.secretDetail],
    ],
  )
  assert.equal(result?.publicPhotoSafe, false)
  assert.equal(calls, 1)
  objects = [bottle]
  assert.equal((await analyze(input, metadata(), 'tr'))?.publicPhotoSafe, false)
  objects = [{ ...bottle, secretDetail: null, secretQuestion: null }]
  assert.equal((await analyze(input, metadata(), 'en'))?.publicPhotoSafe, true)
  objects = []
  assert.deepEqual((await analyze(input, metadata(), 'en'))?.items, [])
})
