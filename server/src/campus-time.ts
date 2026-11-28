export const campusZone = 'Europe/Istanbul'
const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: campusZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** The UTC fields of this value represent Istanbul wall-clock fields, for calendar arithmetic only. */
export function campusWall(instant: Date | number) {
  const p = Object.fromEntries(parts.formatToParts(instant).map((p) => [p.type, p.value]))
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute))
}
export function campusDay(instant: Date | number) {
  return campusWall(instant).toISOString().slice(0, 10)
}
export function shiftDay(day: string, delta: number) {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}
export function campusInstant(day: string, hhmm: string) {
  const wall = Date.parse(day + 'T' + hhmm + ':00Z')
  let instant = wall
  for (let i = 0; i < 2; i++) {
    const correction = wall - campusWall(instant).getTime()
    if (!correction) break
    instant += correction
  }
  return new Date(instant).toISOString()
}
type Script = {
  found: { foundAt: string; createdAt: string }[]
  lost: { lastSeenAt: string | null; createdAt: string }[]
  personal: Record<string, { trail: { start: string; end: string }[]; signals: { at: string }[] }>
}
export function completedDemoDay(script: Script, instant: Date) {
  // A timestamp with a "-Nd" prefix is already on an earlier date.
  const times = [
    ...script.found.flatMap((p) => [p.foundAt, p.createdAt]),
    ...script.lost.flatMap((r) => [r.lastSeenAt, r.createdAt]),
    ...Object.values(script.personal).flatMap((p) => [
      ...p.trail.flatMap((v) => [v.start, v.end]),
      ...p.signals.map((s) => s.at),
    ]),
  ]
    .filter((s): s is string => typeof s === 'string' && /^\d\d:\d\d$/.test(s))
    .sort()
  const wall = campusWall(instant).toISOString()
  const day = wall.slice(0, 10),
    last = times.at(-1) ?? '00:00'
  return wall.slice(11, 16) >= last ? day : shiftDay(day, -1)
}
