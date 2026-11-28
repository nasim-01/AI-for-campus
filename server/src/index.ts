import 'dotenv/config'
import { restoreDemo } from './demo-state'
import { pushRoutes } from './push'
import express, { type Request, type Response, type NextFunction } from 'express'
import cors from 'cors'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { z } from 'zod'
import {
  db,
  place,
  places,
  personal,
  analysis,
  analysisSchema,
  categories,
  metadata,
  metadataSchema,
  now,
  uid,
  pname,
  staffFor,
  notify,
  event,
  root,
  mask,
  notificationView,
  eventView,
  type InternalFound,
  type InternalLost,
} from './data'
import { bi, localized, trText, type Lang } from './i18n'
import { reset } from './history'
import { stats, publicFound, mapPoints, prediction } from './stats'
import { analyze, insights, inferItem } from './tasks'
import {isUnsafePhoto,markUnsafePhoto} from './photo-privacy'
import { assist } from './assist'
import { enqueue, sweep, resetEngine, visibleMatches, matchView } from './engine'
import { HttpError, claim, decision, claimView } from './claims'
import { getProviderConfig, setProviderConfig, testProviders, providerStatus, setAiEventSink } from './ai'
import type { User } from './types'

const app = express(),
  api = express.Router()
const uploads = path.resolve(process.env.REFIND_UPLOAD_DIR ?? path.join(root, 'uploads'))
fs.mkdirSync(uploads, { recursive: true })
const referencePhotos = new Map<string, { filename: string; mediaType: string }>()
const webDist = path.resolve(root, '../app/dist')
const assets = path.join(root, 'public')
app.disable('x-powered-by')
app.use(cors())
app.use((req, res, next) => {
  const start = Date.now()
  res.on('finish', () => {
    if (!req.path.startsWith('/_expo/') && !req.path.startsWith('/refind-assets/'))
      console.log(req.method, req.path, res.statusCode, Date.now() - start + 'ms')
  })
  next()
})
app.use(express.json({ limit: '15mb' }))
function locale(req: Request): Lang {
  return req.acceptsLanguages('tr', 'en') === 'en' ? 'en' : 'tr'
}
function caller(req: Request): User {
  const id = req.get('x-user-id') ?? 'u_elif',
    u = db.users.find((u) => u.id === id)
  if (!u) throw new HttpError(403, 'Geçersiz kullanıcı.', 'Unknown demo user.')
  return u
}
pushRoutes(api, caller)
function staff(req: Request): User {
  const u = caller(req)
  if (!req.get('x-user-id') || u.role === 'student')
    throw new HttpError(403, 'Görevli yetkisi gerekiyor.', 'Staff access required.')
  return u
}
function admin(req: Request) {
  const u = staff(req)
  if (u.role !== 'admin')
    throw new HttpError(403, 'Yönetici yetkisi gerekiyor.', 'Administrator access required.')
  return u
}
function realPost(id: unknown) {
  const post = db.found.find((f) => f.id === id && !f.synthetic)
  if (!post) throw new HttpError(404, 'İlan bulunamadı.', 'Post not found.')
  return post
}
const placeId = z.string().refine((id) => !!place(id))
const date = z.iso.datetime({ offset: true })
const short = z.string().trim().max(1000)
const days = (req: Request, fallback: number) =>
  z.coerce.number().int().min(1).max(365).default(fallback).parse(req.query.days)
const uploaded = z.string().max(14_000_000)
const foundBody = z.object({
  analysis: analysisSchema,
  metadata: metadataSchema.nullish(),
  imageBase64: uploaded.nullish(),
  mediaType: z.string().optional(),
  foundPlaceId: placeId,
  foundAt: date.optional(),
  heldAtPlaceId: placeId,
  heldNote: short.default(''),
})
const lostBody = z.object({
  analysis: analysisSchema.optional(),
  text:z.string().trim().min(1).max(3000).optional(),
  category:z.enum(categories).optional(),
  imageBase64: uploaded.nullish(),
  mediaType: z.string().optional(),
  itemId: short.nullish(),
  lastSeenAt: date.nullish(),
  lastSeenPlaceId: placeId.nullish(),
  lastSeenFloor: z.number().int().min(0).max(100).nullish(),
  lastSeenRoom: z.string().trim().max(120).nullish(),
  likelyPlaceIds: z.array(placeId).max(25).default([]),
})
function readImage(text: string, mime?: string) {
  const data = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i.exec(text)
  const base64 = (data?.[2] ?? text).replace(/\s/g, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 === 1)
    throw new HttpError(400, 'Görsel okunamadı.', 'Invalid image data.')
  const buf = Buffer.from(base64, 'base64')
  const format =
    buf.length > 3 && buf[0] === 255 && buf[1] === 216 && buf[2] === 255
      ? 'jpeg'
      : buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? 'png'
        : buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP'
          ? 'webp'
          : null
  const declared = (data?.[1] ?? mime)?.toLowerCase().replace('image/jpg', 'image/jpeg')
  if (!format || (declared && declared !== 'image/' + format))
    throw new HttpError(400, 'JPEG, PNG veya WebP görseli seçin.', 'Choose a JPEG, PNG or WebP image.')
  return { base64, mime: 'image/' + format, buf, ext: format === 'jpeg' ? 'jpg' : format }
}
function saveImage(
  raw: string | undefined | null,
  mime: string | undefined,
  id: string,
  privateImage: boolean,
) {
  if (!raw) return null
  const image = readImage(raw, mime)
  // Raw photos can expose an ID or the answer even when their text fields are masked.
  if (privateImage||isUnsafePhoto(image.buf)) return null
  const filename = id + '.' + image.ext
  fs.writeFileSync(path.join(uploads, filename), image.buf, { flag: 'wx' })
  return '/uploads/' + filename
}
function resetAll() {
  resetEngine()
  reset()
  referencePhotos.clear()
  for (const file of fs.readdirSync(uploads, { withFileTypes: true })) {
    if (file.isFile() && /^[fl]_[\da-f-]{36}\.(?:jpg|png|webp)$/.test(file.name))
      fs.unlinkSync(path.join(uploads, file.name))
  }
}
reset()
const stateFile = process.env.REFIND_STATE_FILE ||
  (!process.env.REFIND_UPLOAD_DIR && Number(process.env.PORT || 4000) === 4000
    ? path.join(root, '../.refind/demo-state.json') : null)
if (stateFile) {
  const save = restoreDemo(stateFile, referencePhotos)
  api.use((req, res, next) => {
    if (req.method === 'POST') res.once('finish', save)
    next()
  })
}
setAiEventSink((text) => event('provider_fallback', text))
api.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
api.get('/health', (_req, res) => res.json({ ok: true, providers: providerStatus() }))
api.get('/places', (req, res) => res.json(places.map((p) => ({ ...p, short: pname(p.id, locale(req)) }))))
api.get('/users', (_req, res) => res.json(db.users))
api.get('/demo/personal/:userId', (req, res) => {
  if (caller(req).id !== req.params.userId)
    throw new HttpError(403, 'Bu günlük kişisel.', 'This day is private.')
  res.json(localized(personal(req.params.userId as string), locale(req)))
})
api.get('/found', (req, res) => {
  const status = z
    .enum(['all', 'open', 'claim_pending', 'returned', 'expired'])
    .default('open')
    .parse(req.query.status)
  res.json(
    db.found
      .filter((f) => !f.synthetic && (status === 'all' || f.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((f) => publicFound(f, locale(req))),
  )
})
api.get('/found/:id', (req, res) => res.json(publicFound(realPost(req.params.id), locale(req))))
api.get('/found/:id/question', (req, res) => {
  const f = realPost(req.params.id),
    l = locale(req),
    q = f.analysis.secretQuestion
  const generic = trText(
    l,
    'Eşyayı yalnızca sahibinin bileceği bir ayrıntıyla tarif edin.',
    'Describe a detail only the owner would know.',
  )
  res.json({
    question:
      q && (!f.analysis.secretDetail || !q.toLowerCase().includes(f.analysis.secretDetail.toLowerCase()))
        ? localized(q, l)
        : generic,
  })
})
api.post('/ai/analyze', async (req, res) => {
  caller(req)
  const l = locale(req),
    b = z
      .object({
        text: z.string().trim().min(1).max(5000).optional(),
        imageBase64: uploaded.optional(),
        mediaType: z.string().optional(),
        metadata: metadataSchema.nullish(),
        hint: short.optional(),
      })
      .parse(req.body)
  if (!b.imageBase64 && !b.text)
    throw new HttpError(400, 'Bir fotoğraf veya açıklama gerekli.', 'A photo or description is required.')
  const m = metadata(b.metadata),
    image = b.imageBase64 ? readImage(b.imageBase64, b.mediaType) : undefined
  const result = await analyze(
    { text: b.text, hint: b.hint, image: image ? { base64: image.base64, mime: image.mime } : undefined },
    m,
    l,
  )
  if (!result)
    throw new HttpError(
      503,
      'Görsel analizi kullanılamıyor. Formu elle doldurabilirsiniz.',
      'Image analysis unavailable. Fill in the form manually.',
    )
  if (image && !result.publicPhotoSafe) markUnsafePhoto(image.buf)
  if (!result.items.length) throw new HttpError(422,'Fotoğrafta bildirilebilecek bir eşya seçilemedi. Eşyayı yakından çekin veya açıklamasını yazın.','No reportable item was identified. Take a closer photo or describe the item.')
  const candidates = result.items.map(a=>({analysis:a,prediction:prediction(a.category,m.nearestPlaceId,l)}))
  res.json({
    ...candidates[0],
    candidates,
    publicPhotoSafe:result.publicPhotoSafe,
    metadata: m,
    provider: result.provider,
    ms: result.ms,
  })
})
api.post('/found', (req, res) => {
  const u = caller(req),
    lang = locale(req),
    b = foundBody.parse(req.body),
    id = uid('f'),
    m = metadata(b.metadata, b.foundPlaceId),
    a = analysis(b.analysis)
  const f: InternalFound = {
    id,
    finderId: u.id,
    photoUrl: saveImage(b.imageBase64, b.mediaType, id, a.category === 'id_card' || !!a.secretDetail),
    metadata: m,
    analysis: a,
    foundPlaceId: b.foundPlaceId,
    foundAt: b.foundAt ?? m.capturedAt,
    heldAtPlaceId: b.heldAtPlaceId,
    heldNote: mask(b.heldNote),
    custody: place(b.heldAtPlaceId)?.isOfficialDesk ? 'at_desk' : 'with_finder',
    status: 'open',
    createdAt: now(),
    returnedAt: null,
    returnedTo: null,
  }
  db.found.unshift(f)
  u.karma++
  if (f.custody === 'at_desk')
    for (const s of staffFor(f.heldAtPlaceId))
      notify(
        s.id,
        'desk_intake',
        bi('Yeni eşya teslimi', 'New desk intake'),
        bi(
          pname(f.heldAtPlaceId, 'tr') + ' · ' + localized(a.title, 'tr'),
          pname(f.heldAtPlaceId, 'en') + ' · ' + localized(a.title, 'en'),
        ),
        { foundId: id },
      )
  enqueue('found', id, lang)
  res.status(201).json({ post: publicFound(f, lang), matching: 'queued' })
})
api.get('/lost', (req, res) => {
  const id = caller(req).id
  res.json(
    localized(
      db.lost
        .filter((l) => !l.synthetic && l.ownerId === id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      locale(req),
    ),
  )
})
api.get('/lost/:id/reference', (req, res) => {
  const owner = caller(req)
  if (!req.get('x-user-id'))
    throw new HttpError(403, 'Eşya sahibinin hesabı gerekli.', 'An explicit owner identity is required.')
  const report = db.lost.find((l) => !l.synthetic && l.id === req.params.id && l.ownerId === owner.id)
  const photo = report && referencePhotos.get(report.id)
  if (!photo) throw new HttpError(404, 'Referans fotoğrafı bulunamadı.', 'Reference photo not found.')
  res.json({
    imageBase64: fs.readFileSync(path.join(uploads, photo.filename)).toString('base64'),
    mediaType: photo.mediaType,
  })
})
api.post('/lost', (req, res) => {
  const u = caller(req),
    lang = locale(req),
    b = lostBody.parse(req.body)
  if(!b.analysis&&!b.text)throw new HttpError(400,'Eşyanızı tarif edin.','Describe your item.')
  const item=b.analysis?analysis(b.analysis):inferItem(b.text!,lang)
  if(b.category&&!b.analysis){
    if(item.subcategory===item.category)item.subcategory=b.category
    item.category=b.category
  }
  const l: InternalLost = {
    id: uid('l'),
    ownerId: u.id,
    itemId: b.itemId ?? null,
    analysis: analysis(item),
    lastSeenAt: b.lastSeenAt ?? null,
    lastSeenPlaceId: b.lastSeenPlaceId ?? null,
    lastSeenFloor: b.lastSeenFloor ?? null,
    lastSeenRoom: b.lastSeenRoom || null,
    hasReferencePhoto: false,
    likelyPlaceIds: [...new Set(b.likelyPlaceIds)],
    status: 'open',
    createdAt: now(),
    resolvedAt: null,
  }
  // A reference may be months old. Its capture time and location are not last-seen evidence.
  if (b.imageBase64 != null) {
    const image = readImage(b.imageBase64, b.mediaType)
    const filename = l.id + '.' + image.ext
    fs.writeFileSync(path.join(uploads, filename), image.buf, { flag: 'wx', mode: 0o600 })
    referencePhotos.set(l.id, { filename, mediaType: image.mime })
    l.hasReferencePhoto = true
  }
  db.lost.unshift(l)
  enqueue('lost', l.id, lang)
  res.status(201).json({ report: localized(l, lang), matching: 'queued' })
})
api.get('/matches', (req, res) => {
  const u = caller(req),
    lang = locale(req)
  const rows = visibleMatches(u.id, u.role !== 'student')
    .filter(
      (m) =>
        (!req.query.lostId || req.query.lostId === m.lostId) &&
        (!req.query.foundId || req.query.foundId === m.foundId),
    )
    .sort((a, b) => b.probability - a.probability)
    .map((m) => ({ ...matchView(m, lang), post: publicFound(realPost(m.foundId), lang) }))
  res.json(rows)
})
api.post('/assist', async (req, res) => {
  if(!req.get('x-user-id'))throw new HttpError(403,'Asistan için hesap seçin.','Select an account to use the assistant.')
  res.json(await assist(req.body, caller(req).id, locale(req)))
})
api.get('/claims', (req, res) => {
  const u = caller(req),
    isStaff = u.role !== 'student',
    lang = locale(req)
  res.json(
    db.claims
      .filter(
        (c) => (isStaff || c.claimantId === u.id) && (!req.query.status || req.query.status === c.status),
      )
      .map((c) => {
        const f = realPost(c.foundId)
        return {
          ...claimView(c, isStaff, lang),
          post: publicFound(f, lang),
          claimant: db.users.find((u) => u.id === c.claimantId),
          ...(isStaff && {
            secretDetail: localized(f.analysis.secretDetail, lang),
            secretQuestion: localized(f.analysis.secretQuestion, lang),
          }),
        }
      }),
  )
})
api.post('/claims', async (req, res) => {
  const b = z.object({ foundId: short.min(1), answer: short.min(1) }).parse(req.body),
    lang = locale(req)
  res.status(201).json(claimView(await claim(b.foundId, b.answer, caller(req), lang), false, lang))
})
api.post('/claims/:id/decision', (req, res) => {
  const u = staff(req),
    lang = locale(req),
    b = z.object({ decision: z.enum(['approved', 'rejected']), note: short.default('') }).parse(req.body),
    c = db.claims.find((c) => c.id === req.params.id)
  if (!c) throw new HttpError(404, 'Talep bulunamadı.', 'Claim not found.')
  res.json(decision(c, b.decision, b.note, u, lang))
})
api.get('/notifications', (req, res) => {
  const u = caller(req),
    since = req.query.since ? date.parse(req.query.since) : null
  res.json(
    db.notifications
      .filter((n) => n.userId === u.id && (!since || Date.parse(n.createdAt) > Date.parse(since)))
      .map((n) => notificationView(n, locale(req))),
  )
})
api.post('/notifications/:id/read', (req, res) => {
  const u = caller(req),
    n = db.notifications.find((n) => n.id === req.params.id && n.userId === u.id)
  if (!n) throw new HttpError(404, 'Bildirim bulunamadı.', 'Notification not found.')
  n.read = true
  res.json({ ok: true })
})
api.get('/engine/events', (req, res) => {
  const since = req.query.since ? date.parse(req.query.since) : null
  res.json(
    db.events
      .filter((e) => !since || Date.parse(e.at) > Date.parse(since))
      .slice(0, 50)
      .map((e) => eventView(e, locale(req))),
  )
})
api.get('/stats', (req, res) => res.json(stats(days(req, 60), locale(req))))
api.get('/stats/insights', async (req, res) => {
  const n = days(req, 60),
    l = locale(req)
  res.json(await insights(stats(n, l), l, n))
})
api.get('/map/points', (req, res) =>
  res.json(
    mapPoints(
      days(req, 30),
      String(req.query.layers ?? 'lost,found,held').split(','),
      String(req.query.focus ?? '')
        .split(',')
        .filter(Boolean),
      locale(req),
    ),
  ),
)
api.get('/admin/ai-config', (req, res) => {
  admin(req)
  res.json(getProviderConfig())
})
api.post('/admin/ai-config', (req, res) => {
  admin(req)
  try {
    res.json(setProviderConfig(req.body?.providers))
  } catch {
    throw new HttpError(400, 'Sağlayıcı yapılandırması geçersiz.', 'Invalid provider configuration.')
  }
})
api.post('/admin/ai-test', async (req, res) => {
  admin(req)
  res.json(await testProviders())
})
api.post('/dev/reset', (req, res) => {
  staff(req)
  resetAll()
  res.json({ ok: true })
})
app.use('/api', api, (_req, res) =>
  res.status(404).json({ error: 'API yolu bulunamadı / API route not found' }),
)
app.get('/admin', (_req, res) => res.sendFile(path.join(assets, 'admin.html')))
app.get('/map', (_req, res) => res.sendFile(path.join(assets, 'map.html')))
app.use(
  '/uploads',
  (req, res, next) => {
    if (db.found.some((item) => item.photoUrl === '/uploads' + req.path)) return next()
    res.sendStatus(404)
  },
  express.static(uploads, {
    index: false,
    fallthrough: false,
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }),
)
app.use(express.static(assets, { index: false }))
const expoRoutes = ['/', '/post', '/notifications', '/me', '/item', '/campus-map', '/board', '/ask','/reports','/report-lost']
app.get(expoRoutes, (req, res, next) => {
  if (!req.get('accept')?.includes('text/html') || !fs.existsSync(path.join(webDist, 'index.html')))
    return next()
  res.vary('Accept').sendFile(path.join(webDist, 'index.html'))
})
app.use(api)
app.use(express.static(webDist))
app.get('/{*path}', (req, res, next) => {
  if (!req.accepts('html') || path.extname(req.path) || !fs.existsSync(path.join(webDist, 'index.html')))
    return next()
  res.sendFile(path.join(webDist, 'index.html'))
})
app.use((_req, res) => res.status(404).json({ error: 'Bulunamadı / Not found' }))
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const l = locale(req)
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: trText(l, err.tr, err.en) })
    return
  }
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: trText(l, 'Gönderilen alanları kontrol edin.', 'Check the submitted fields.'),
      fields: err.issues.map((i) => i.path.join('.')).slice(0, 10),
    })
    return
  }
  const code = (err as { status?: number })?.status ?? 500
  if (code >= 500)
    console.error('Request failed', req.method, req.path, err instanceof Error ? err.name : 'error')
  res.status(code).json({
    error:
      code === 413
        ? trText(l, 'Dosya çok büyük.', 'File too large.')
        : trText(l, 'İstek tamamlanamadı.', 'Request could not be completed.'),
  })
})
const port = Number(process.env.PORT || 4000)
app.listen(port, process.env.REFIND_HOST || '0.0.0.0', () => {
  console.log('Refind · http://localhost:' + port)
  for (const ifaces of Object.values(os.networkInterfaces()))
    for (const iface of ifaces ?? [])
      if (iface.family === 'IPv4' && !iface.internal)
        console.log('LAN · http://' + iface.address + ':' + port)
})
setInterval(sweep, 60000).unref()
