import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Request, Router } from 'express'
import * as webpush from 'web-push'
import { z } from 'zod'

const folder = fileURLToPath(new URL('../../.refind/', import.meta.url))
function keys() {
  const file = path.join(folder, 'web-push-keys.json')
  if (!fs.existsSync(file)) {
    fs.mkdirSync(folder, { recursive: true })
    try { fs.writeFileSync(file, JSON.stringify(webpush.generateVAPIDKeys()), { flag: 'wx', mode: 0o600 }) }
    catch (err) { if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err }
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')) as ReturnType<typeof webpush.generateVAPIDKeys>
}
const subscription = z.object({
  endpoint: z.url().max(4096).refine((value) => {
    const u = new URL(value)
    return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
      /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(u.hostname)
  }),
  keys: z.object({ auth: z.string().regex(/^[\w-]{22}$/), p256dh: z.string().regex(/^[\w-]{87}$/) }),
})
const devices = new Map<string, { user: string, en: boolean, sub: webpush.PushSubscription }>()
const deviceFile = path.join(folder, 'web-push-devices.json')
if (fs.existsSync(deviceFile)) {
  const saved = JSON.parse(fs.readFileSync(deviceFile, 'utf8')) as {user: string, en: boolean, sub: webpush.PushSubscription}[]
  for (const device of saved) if (subscription.safeParse(device.sub).success) devices.set(device.sub.endpoint, device)
}
function saveDevices() {
  fs.mkdirSync(folder, {recursive:true})
  fs.writeFileSync(deviceFile + '.tmp', JSON.stringify([...devices.values()]), {mode: 0o600})
  fs.renameSync(deviceFile + '.tmp', deviceFile)
}
export function pushRoutes(api: Router, caller: (req: Request) => { id: string }) {
  api.get('/push/key', (_req, res) => { res.json({ publicKey: keys().publicKey }) })
  api.post('/push/subscribe', (req, res) => {
    const sub = subscription.parse(req.body)
    devices.set(sub.endpoint, { user: caller(req).id, en: req.acceptsLanguages('tr', 'en') === 'en', sub })
    saveDevices()
    res.json({ ok: true })
  })
}
export function sendMatchPush(user: string, id: string) {
  for (const [endpoint, device] of devices) {
    if (device.user !== user) continue
    const title = device.en ? 'Refind · New possible match' : 'Refind · Yeni olası eşleşme'
    const body = device.en ? 'Open your notifications to review the item.' : 'Eşyayı incelemek için bildirimlerini aç.'
    try {
      void webpush.sendNotification(device.sub, JSON.stringify({ title, body, id, user }), {
        TTL: 3600, timeout: 10000, vapidDetails: { subject: 'mailto:refind@example.org', ...keys() },
      }).catch((err) => { if (err.statusCode === 404 || err.statusCode === 410) { devices.delete(endpoint); saveDevices() } })
    } catch { /* The in-app inbox remains available on delivery failure. */ }
  }
}

