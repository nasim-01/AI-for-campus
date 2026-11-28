import { createHash } from 'node:crypto'

const unsafe = new Map<string, number>()
const ttl = 24 * 60 * 60 * 1000
const digest = (image: Buffer) => createHash('sha256').update(image).digest('hex')
export function markUnsafePhoto(image: Buffer) {
  const key = digest(image)
  unsafe.delete(key)
  unsafe.set(key, Date.now() + ttl)
  for (const [hash, expiry] of unsafe) {
    if (expiry > Date.now() && unsafe.size <= 4000) break
    unsafe.delete(hash)
  }
}
export function isUnsafePhoto(image: Buffer) {
  const key = digest(image),
    expiry = unsafe.get(key)
  if (!expiry) return false
  if (expiry > Date.now()) return true
  unsafe.delete(key)
  return false
}
