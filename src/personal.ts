import type { Booking, Service } from './booking'
const stamp = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z/, 'Z')
export function calendarEntry(b: Booking, now = Date.now()) {
  const start = Date.parse(b.day + 'T' + b.hour + ':00+07:00')
  if (b.status !== 'confirmed' || b.paidAt || !(start > now) || !(b.duration > 0)) return ''
  const escape = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/\r\n?|\n/g, '\\n')
      .replace(/[,;]/g, '\\$&')
  const fold = (s: string) => {
    let line = '',
      output = ''
    for (const ch of s) {
      if (new TextEncoder().encode(line + ch).length > 75) {
        output += line + '\r\n'
        line = ' '
      }
      line += ch
    }
    return output + line
  }
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TN Spa//Booking//VI',
    'BEGIN:VEVENT',
    'UID:' + encodeURIComponent(b.id) + '@tn-spa-bmt-667.web.app',
    'DTSTAMP:' + stamp(now),
    'DTSTART:' + stamp(start),
    'DTEND:' + stamp(start + b.duration * 60000),
    'SUMMARY:' + escape(b.label || 'TN Spa'),
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
export function favoritesFromVisits(rows: Booking[], list: Service[]) {
  const scores = new Map<number, number>()
  for (const b of rows)
    if (b.paidAt && b.status === 'confirmed' && list[b.service]?.active !== false)
      scores.set(b.service, (scores.get(b.service) ?? 0) + 1)
  if (!scores.size) return []
  const score = (i: number) =>
    [...scores].reduce(
      (s, [id, n]) =>
        s +
        n * (id === i ? 3 : list[id]?.category && list[id]?.category === list[i].category ? 1 : 0),
      0,
    )
  return list
    .map((_, i) => i)
    .filter((i) => score(i) > 0)
    .sort((a, b) => score(b) - score(a))
}
