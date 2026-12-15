import assert from 'node:assert/strict'
import test from 'node:test'
import { trip } from '../backend/trip.js'
import { chat } from '../backend/chat.js'

test('a customer cannot read another booking or choose a support recipient', async () => {
  const paths = []
  const env = {
    store: {
      get: async (key) =>
        key === 'system/business'
          ? { locationVersion: 2, staff: [], spas: [] }
          : { status: 'confirmed', progress: 'travel', customer: 'other', detail: { techId: 3 } },
      snapshot: async (key) => {
        paths.push(key)
        return null
      },
    },
  }
  await assert.rejects(
    trip(env, { id: 'visitor', email: 'visitor@test.test' }, 'booking', 'guest', null, Date.now()),
  )
  assert.deepEqual(await chat(env, { id: 'visitor' }, false, '/chat/other', null, Date.now()), [])
  assert.deepEqual(paths, ['supportThreads/visitor'])
})
