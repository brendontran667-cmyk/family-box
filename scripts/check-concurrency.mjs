// Run with FIRESTORE_EMULATOR_HOST=127.0.0.1:PORT and node --experimental-strip-types.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { adminFirestore } from '../functions/firestore-admin.js'
import { create, decide, collect, cancel, settle } from '../backend/orders.js'
import { settings } from '../backend/business.js'
import { dateOptions } from '../src/booking.ts'
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/)
const require = createRequire(new URL('../functions/index.js', import.meta.url))
const app = require('firebase-admin/app').initializeApp({ projectId: 'demo-tn-' + Date.now() })
const db = require('firebase-admin/firestore').getFirestore(app)
db.settings({ ignoreUndefinedProperties: true })
const store = adminFirestore(db)
const c = await settings({ DB: { prepare: () => ({ first: async () => null }) } })
const now = Date.now(),
  guest = 'test'
const staff = {
  id: 0,
  name: 'Tester',
  active: true,
  areas: [0],
  services: [0],
  week: [0, 1, 2, 3, 4, 5, 6],
  off: [],
  shifts: [],
  home: true,
  spas: [],
  open: '08:00',
  close: '20:00',
  lat: 12.68,
  lng: 108.05,
}
c.staff = [staff]
const input = {
  name: 'Guest',
  phone: '0900000000',
  address: 'Test address',
  terms: '2026-12-v2',
  mode: 'home',
  duration: 60,
  service: 0,
  day: dateOptions(now)[1],
  hour: '10:00',
  area: c.areas[0].name,
  price: 460000,
  basePrice: 480000,
  promoCode: 'TEST',
  pointsUse: 100,
}
await store.commit([
  ['system/guard', { revision: 0 }, false],
  ['system/business', c, false],
  ['customers/test', { points: 100 }, false],
  [
    'promotions/TEST',
    { code: 'TEST', maxUses: 1, uses: 0, type: 'fixed', value: 10000, active: true },
    false,
  ],
])
async function race(label, fn) {
  const stores = [adminFirestore(db), adminFirestore(db)]
  await Promise.all(stores.map((s) => s.begin()))
  // Both contenders must finish reading before either commits.
  let ready = 0,
    release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  for (const s of stores) {
    const save = s.save
    s.save = async (...writes) => {
      if (++ready === 2) release()
      await gate
      return save(...writes)
    }
  }
  const result = await Promise.allSettled(
    stores.map((store) => fn({ store, AUTH_KEY: 'a'.repeat(64) })),
  )
  const won = result.filter((x) => x.status === 'fulfilled')
  assert.equal(won.length, 1, JSON.stringify(result))
  const lost = result.find((x) => x.status === 'rejected')
  assert.equal(lost.reason.status, 409, lost.reason.message)
  console.log(label, '1 success, 1 conflict')
  return won[0].value
}
try {
  const order = (env) => create(env, guest, { ...input, requestKey: crypto.randomUUID() }, now)
  const first = await race('redeem', order)
  assert.equal((await store.get('customers/test')).points, 0)
  assert.equal((await store.get('promotions/TEST')).uses, 1)
  await race('refund', (env) => cancel(env, guest, first.id, now))
  assert.equal((await store.get('customers/test')).points, 100)
  assert.equal((await store.get('promotions/TEST')).uses, 0)
  const { id } = await race('rebook', order)
  await race('approve', (env) => decide(env, id, { techId: 0, status: 'confirmed' }, now))
  const end = (await store.get('bookings/' + id)).end_at
  await race('collect', (env) =>
    collect(env, id, { amount: input.price, tip: 1, holder: 'platform' }, end),
  )
  assert.equal((await store.get('customers/test')).points, 46)
  await race('disburse', (env) =>
    settle(env, id, end + 1, { party: 'tech', amount: 1000, reference: 'CK1' }),
  )
  assert.equal((await store.get('receipts/' + id)).transfers.length, 1)
} finally {
  await db.terminate()
}
