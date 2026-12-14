import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cancelCost,
  price,
  dateOptions,
  firstDay,
  openSlot,
  timestamp,
  slots,
} from '../src/booking.ts'

const booking = {
  mode: 'home',
  service: 0,
  day: '2026-12-15',
  area: 'Quận 1',
  duration: 90,
  hour: '10:00',
  person: 0,
}
const morning = timestamp(booking.day, '07:00')

test('Vietnam calendar rolls over at midnight, including New Year', () => {
  assert.equal(dateOptions(Date.parse('2026-12-31T16:59:00Z'))[0], '2026-12-31')
  assert.equal(dateOptions(Date.parse('2026-12-31T17:00:00Z'))[0], '2027-01-01')
})
test('quoted prices include stones and change with venue and duration', () => {
  assert.equal(price(0, 'home', 90), 640000)
  assert.equal(price(0, 'spa', 90), 560000)
  assert.equal(price(3, 'home', 90), 720000)
})
test('free cancellation only above two hours, then 20% until 30 minutes, then 50%', () => {
  for (const [clock, amount] of [
    ['07:59', 0],
    ['08:00', 128000],
    ['09:30', 128000],
    ['09:31', 320000],
  ])
    assert.equal(cancelCost(booking, timestamp(booking.day, clock)), amount)
})
test('matches area, skills, shift, lead time, and closing time', () => {
  assert.ok(openSlot(booking, [], morning))
  for (const patch of [
    { area: 'Quận 3' },
    { service: 2 },
    { hour: '08:00' },
    { hour: '22:00' },
    { duration: 75 },
  ])
    assert.equal(openSlot({ ...booking, ...patch }, [], morning), false)
  const late = timestamp(booking.day, '09:25')
  assert.equal(openSlot(booking, [], late), false)
  assert.equal(openSlot({ ...booking, mode: 'spa' }, [], late), true)
})
test('same therapist across venues has travel time and a room has setup time', () => {
  const spa = { ...booking, mode: 'spa', hour: '12:00' }
  assert.ok(openSlot(spa, [], morning))
  assert.equal(openSlot(spa, [booking], morning), false)
  assert.ok(openSlot(spa, [{ ...booking, duration: 60 }], morning))
  const otherStaff = { ...booking, mode: 'spa', person: 1, duration: 120 }
  assert.equal(openSlot(spa, [otherStaff], morning), false)
  assert.ok(openSlot(spa, [{ ...otherStaff, duration: 90 }], morning))
})
test('does not double book a client, and advances to tomorrow after closing', () => {
  assert.equal(openSlot(booking, [{ ...booking, person: 1 }], morning), false)
  const late = timestamp(booking.day, '22:00')
  assert.deepEqual(slots({ ...booking, hour: '' }, 0, [], late), [])
  assert.equal(firstDay({ ...booking, hour: '' }, [], late), '2026-12-16')
})
