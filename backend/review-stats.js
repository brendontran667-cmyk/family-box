// Legacy receipts have a single rating. A group receipt can now have one per therapist.
export function reviewRows(records) {
  return records.flatMap((r) =>
    r.reviews
      ? r.reviews.map((item) => ({
          ...item,
          booking: r.booking,
          service: r.service,
          day: r.day,
          venue: r.venue,
        }))
      : r.stars
        ? [r]
        : [],
  )
}
export function summarize(rows) {
  const answers = rows.filter((x) => typeof x.again === 'boolean')
  const ratio = (items, condition) =>
    items.length ? Math.round((items.filter(condition).length / items.length) * 100) + '%' : '—'
  const average = (values) =>
    values.length ? values.reduce((n, x) => n + x, 0) / values.length : null
  return {
    count: rows.length,
    rating: average(rows.map((x) => x.stars)),
    satisfied: ratio(rows, (x) => x.stars >= 4),
    again: ratio(answers, (x) => x.again),
    answers: answers.length,
    low: rows.filter((x) => x.stars <= 3).length,
    scores: Object.fromEntries(
      ['skill', 'attitude', 'punctuality', 'hygiene'].map((k) => [
        k,
        average(rows.map((x) => x.scores?.[k]).filter(Number.isInteger)),
      ]),
    ),
  }
}
export function ranking(rows) {
  const groups = new Map()
  for (const r of rows) {
    const id = r.tech_id ?? 'name:' + r.tech
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(r)
  }
  return [...groups]
    .map(([id, items]) => ({ id, name: items[0].tech, ...summarize(items) }))
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        b.count - a.count ||
        String(a.name).localeCompare(String(b.name), 'vi'),
    )
}
