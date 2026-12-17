import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, actor, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { ranking, reviewRows, summarize } from '../backend/review-stats.js'
import { ratingsFor } from '../backend/matching.js'

test('per-therapist reviews, private feedback, favorites, payment reminder and owner alert', async (t) => {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const guest = await user('guest'),
    other = await user('other'),
    owner = await user('owner')
  const sent = []
  env.messaging = {
    send: async (data) => {
      sent.push(data)
    },
  }
  const id = crypto.randomUUID(),
    customer = actor('guest'),
    now = Date.now()
  const detail = {
    techId: 1,
    reviewLocale: 'ko',
    label: 'Massage',
    techShare: 40,
    groupSize: 2,
    groupAssignments: [
      { techId: 1, name: 'Mai', image: 'mai.jpg' },
      { techId: 2, name: 'An', image: 'an.jpg' },
    ],
  }
  const booking = {
    id,
    customer,
    status: 'confirmed',
    service: 0,
    detail,
    technician: 'Mai',
    mode: 'home',
    start_at: now - 4000000,
    end_at: now - 10000,
    created_at: now - 8000000,
    price: 250000,
    duration: 60,
    area: 'BMT',
  }
  await store.commit([
    ['bookings/' + id, booking],
    ['pushDevices/owner', { devices: ['owner-device'] }],
    ['pushDevices/u-' + customer, { devices: ['guest-device'] }],
  ])
  const path = '/bookings/' + id + '/review'
  const entry = {
    techId: 2,
    stars: 3,
    again: false,
    comment: 'Private',
    scores: { skill: 5, attitude: 3, hygiene: 4, punctuality: 2 },
  }
  assert.equal((await call(path, guest, entry)).status, 409)
  const paid = await call('/ops/' + id + '/collect', owner, {
    amount: 250000,
    tip: 0,
    holder: 'platform',
  })
  assert.equal(paid.status, 200, JSON.stringify(paid.data))
  assert.equal(sent[0].token, 'guest-device')
  assert.match(sent[0].notification.body, /평가/)
  assert.equal((await call(path, other, entry)).status, 409)
  for (const invalid of [
    { techId: 9 },
    { stars: 6 },
    { scores: { skill: 0 } },
    { again: 'false' },
    { comment: 'a'.repeat(501) },
  ])
    assert.equal((await call(path, guest, { ...entry, ...invalid })).status, 400)
  assert.equal((await call(path, guest, entry)).status, 200)
  assert.equal((await call(path, guest, entry)).status, 409)
  assert.equal(sent[1].token, 'owner-device')
  assert.match(sent[1].notification.body, /3\/5/)
  assert.equal((await call(path, guest, { stars: 5, techId: 1, again: true })).status, 200)
  assert.equal(sent.length, 2)
  const [b] = (await call('/bookings', guest)).data
  assert.equal(b.reviewedTechs.length, 2)
  assert.equal(b.groupAssignments[1].image, 'an.jpg')
  assert.ok(!JSON.stringify(b).includes('Private'))
  const key = '/favorite-techs',
    input = { techId: 2, booking: id, enabled: true }
  assert.equal((await call(key, other, input)).status, 403)
  assert.equal((await call(key, guest, input)).data[0].name, 'An')
  assert.deepEqual((await call(key, other)).data, [])
  assert.deepEqual((await call(key, guest, { ...input, enabled: false })).data, [])
  const receipt = await store.get('receipts/' + id)
  assert.equal(receipt.amount, 250000)
  const rows = reviewRows([receipt, { tech_id: 1, tech: 'Mai', stars: 4 }])
  assert.equal(rows.length, 3)
  assert.equal(summarize(rows).satisfied, '67%')
  assert.equal(summarize(rows).again, '50%')
  assert.equal(summarize(rows).low, 1)
  assert.equal(ranking(rows)[0].rating, 4.5)
  assert.equal(ranking(rows)[1].scores.hygiene, 4)
  assert.deepEqual(
    (await ratingsFor(store)).sort((a, b) => a.tech_id - b.tech_id).map((x) => x.stars),
    [5, 3],
  )
})
