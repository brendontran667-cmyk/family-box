import test from 'node:test'
import assert from 'node:assert/strict'
import { allocation, share, coverage, km } from '../backend/allocation.js'
import { trip } from '../backend/trip.js'

test('primary rate, return booking, tips and rounding conserve every đồng', () => {
  assert.deepEqual(allocation(500000, 72, 20, null), { tech: 360000, spa: 100000, platform: 40000 })
  assert.deepEqual(allocation(500000, 72, 20, 5), { tech: 250000, spa: 225000, platform: 25000 })
  for (const total of [1, 10001, 500001, 999999])
    for (const n of [1, 2, 3, 4]) {
      const split = allocation(total, 50, 50, null)
      assert.equal(split.platform, 0)
      for (const amount of [split.tech, total]) {
        const parts = Array.from({ length: n }, (_, i) => share(amount, n, i))
        assert.equal(
          parts.reduce((a, b) => a + b),
          amount,
        )
        assert.ok(Math.max(...parts) - Math.min(...parts) <= 1)
      }
    }
})
test('area and service coverage excludes paused, inactive and out-of-zone staff', () => {
  const t = { active: true, areas: [1], services: [2] }
  const c = {
    staff: [
      t,
      { ...t, paused: true },
      { ...t, active: false },
      { ...t, areas: [3] },
      { ...t, services: [] },
    ],
  }
  assert.deepEqual(coverage(c, { id: 1 }, 2), [t])
  const origin = { lat: 0, lng: 0 }
  for (const d of [4.99, 5, 5.01])
    assert.equal(km(origin, { lat: ((d / 6371) * 180) / Math.PI, lng: 0 }) <= 5, d <= 5)
})
test('travel only, private GPS, immediate stop, generation isolation and expiry', async () => {
  const tech = { id: 1, active: true, loginEmail: 'tech@example.test' }
  const row = {
    status: 'confirmed',
    mode: 'home',
    customer: 'a',
    progress: 'accepted',
    detail: { techId: 1 },
    end_at: 200000,
    lat: 12,
    lng: 108,
  }
  const data = { 'bookings/b': row, 'system/business': { staff: [tech], spas: [] } }
  const env = {
    store: {
      get: async (k) => data[k],
      snapshot: async (k) => data[k] && { data: data[k], time: '1' },
      commit: async ([[k, v]]) => (data[k] = v),
    },
  }
  const send = (body) => trip(env, { email: tech.loginEmail }, 'b', 'team', body, 100)
  const read = (id = 'a', now = 102) => trip(env, { id }, 'b', 'guest', null, now)
  const point = { lat: 12.1, lng: 108, session: 'new' }
  await assert.rejects(send(point), { status: 409 })
  row.progress = 'travel'
  row.progressTimes = { travel: 99 }
  await send(point)
  await assert.rejects(read('b'), { status: 403 })
  await send({ stop: true, session: 'old' })
  assert.equal((await read()).length, 2)
  assert.equal((await read('a', 120100)).length, 1)
  await send({ stop: true, session: 'new' })
  assert.equal((await read()).length, 1)
  await send(point)
  tech.pushGeneration = 'changed'
  assert.equal((await read()).length, 1)
  await send(point)
  row.progress = 'arrived'
  assert.equal((await read()).length, 1)
  await assert.rejects(read('a', 200000), { status: 404 })
})
