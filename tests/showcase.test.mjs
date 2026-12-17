import test from 'node:test'
import assert from 'node:assert/strict'
import { showcase } from '../backend/showcase.js'
test('home offers require opt-in, valid dates and remaining uses, reviews never expose private fields', async () => {
  const offer = {
    active: true,
    published: true,
    code: 'OPEN',
    type: 'percent',
    value: 5,
    expiresAt: 20,
  }
  const data = {
    promotions: [
      offer,
      { ...offer, published: false },
      { ...offer, expiresAt: 10 },
      { ...offer, maxUses: 1, uses: 1 },
      { ...offer, active: false },
    ],
    receipts: [
      {
        mode: 'spa',
        spa_id: 0,
        stars: 4,
        reviews: [
          { stars: 5, publicNote: 'Good', comment: 'private', spaComment: 'private', tech_id: 8 },
          { stars: 3, comment: 'private' },
        ],
      },
      { mode: 'home', stars: 5, comment: 'private' },
    ],
  }
  assert.deepEqual(await showcase({ query: async (key) => data[key] }, 10), {
    offers: [{ code: 'OPEN', type: 'percent', value: 5, expiresAt: 20 }],
    ratings: { 0: { total: 8, count: 2 } },
    reviews: [{ stars: 5, text: 'Good' }],
  })
})
