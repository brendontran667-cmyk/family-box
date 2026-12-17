// Only return fields explicitly intended for the public homepage.
export async function showcase(store, now) {
  const [codes, receipts] = await Promise.all([
    store.query('promotions', 'published', 'EQUAL', true),
    store.query('receipts', 'stars', 'GREATER_THAN', 0),
  ])
  const offers = codes
    .filter(
      (x) =>
        x.published === true &&
        x.active &&
        (!x.expiresAt || x.expiresAt > now) &&
        (!x.maxUses || x.uses < x.maxUses),
    )
    .map(({ code, type, value, expiresAt }) => ({ code, type, value, expiresAt }))
  const ratings = {},
    reviews = []
  for (const row of receipts) {
    for (const r of row.reviews ?? [row]) {
      if (!(r.stars >= 1 && r.stars <= 5)) continue
      if (row.mode === 'spa' && Number.isInteger(row.spa_id)) {
        const a = (ratings[row.spa_id] ??= { count: 0, total: 0 })
        a.count++
        a.total += r.stars
      }
      if (r.publicNote) reviews.push({ stars: r.stars, text: r.publicNote, time: r.reviewed_at })
    }
  }
  return {
    offers,
    ratings,
    reviews: reviews
      .sort((a, b) => b.time - a.time)
      .slice(0, 6)
      .map(({ stars, text }) => ({ stars, text })),
  }
}
