// The PHP endpoints store times as New York wall-clock text, "Y-m-d H:i:s"
// (e.g. "2026-11-19 14:05:00"). parseServerTime turns one into a Date, so it
// shows in the player's own time zone, daylight saving included.

let nyParts = null
try {
  nyParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
} catch {
  // no time zone data: the times are read as the browser's own time
}

// How far New York's clock is from UTC at this moment, in ms (e.g. -5 hours)
function nyOffset(ms) {
  const p = Object.fromEntries(nyParts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms
}

export function parseServerTime(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(String(value ?? '').trim())
  if (!m) return null
  const [, y, mo, d, h, mi, s] = m.map(Number)
  if (!nyParts) return new Date(y, mo - 1, d, h, mi, s)
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, s)
  let ms = asUtc - nyOffset(asUtc)
  // near a daylight saving change the offset can differ an hour later
  const again = asUtc - nyOffset(ms)
  if (again !== ms) ms = again
  return new Date(ms)
}
