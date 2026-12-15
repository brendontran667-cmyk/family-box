import test from 'node:test'
import assert from 'node:assert/strict'
import { outstanding, transfer } from '../backend/settlements.js'
test('partial settlement records separate balances and prohibits duplicate references or excess amounts', () => {
  const original = { holder: 'tech', tech_amount: 700, spa_amount: 100, platform: 200 }
  const body = { party: 'spa', amount: 50, reference: 'T1' }
  const one = transfer(original, body, 1)
  assert.equal(outstanding(one, 'spa'), 50)
  assert.throws(() => transfer(one, body, 2))
  assert.throws(() => transfer(one, { ...body, amount: 60, reference: 'T2' }, 2))
  const two = transfer(one, { ...body, reference: 'T2' }, 2)
  assert.equal(two.settled_at, undefined)
  assert.equal(transfer(two, { party: 'platform', amount: 200, reference: 'T3' }, 3).settled_at, 3)
})
