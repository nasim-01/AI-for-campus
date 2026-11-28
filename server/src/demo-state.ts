import fs from 'node:fs'
import path from 'node:path'
import { db } from './data'

type Reference = { filename: string; mediaType: string }
export function restoreDemo(file: string, references: Map<string, Reference>) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  let previous = ''
  if (fs.existsSync(file)) {
    previous = fs.readFileSync(file, 'utf8')
    const state = JSON.parse(previous) as { db: typeof db; referencePhotos: [string, Reference][] }
    Object.assign(db, state.db)
    for (const [id, photo] of state.referencePhotos) references.set(id, photo)
  }
  function save() {
    const next = JSON.stringify({ db, referencePhotos: [...references] })
    if (next === previous) return
    fs.writeFileSync(file + '.tmp', next, { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
    previous = next
  }
  setInterval(save, 2000).unref()
  process.on('exit', save)
  return save
}
