import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cancelCost,
  price,
  locationLabel,
  dateOptions,
  firstDay,
  available,
  timestamp,
  slots,
} from '../src/booking.ts'

const booking = {
  mode: 'home',
  service: 0,
  day: '2026-12-15',
  area: 'TP. Buôn Ma Thuột',
  duration: 90,
  hour: '10:00',
  status: 'confirmed',
  price: 640000,
}
const morning = timestamp(booking.day, '07:00')

test('shows the place once and preserves historical addresses without a city', () => {
  const city = 'Buôn Ma Thuột, Đắk Lắk'
  assert.equal(locationLabel(booking.area, city), city)
  assert.equal(locationLabel('Buôn Ma Thuột', city), city)
  assert.equal(locationLabel('Tân Lợi', city), 'Tân Lợi, ' + city)
  assert.equal(locationLabel('Quận 1'), 'Quận 1')
  assert.equal(locationLabel('Quận 3', 'TP.HCM'), 'Quận 3, TP.HCM')
})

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
test('checks area, lead time, service, duration and closing time', () => {
  assert.ok(available(booking, morning))
  for (const patch of [
    { area: 'Ngoài vùng' },
    { service: 7 },
    { hour: '22:00' },
    { duration: 75 },
    { day: '2026-12-22' },
  ]) {
    assert.equal(available({ ...booking, ...patch }, morning), false)
  }
  const late = timestamp(booking.day, '09:25')
  assert.equal(available(booking, late), false)
  assert.equal(available({ ...booking, mode: 'spa' }, late), true)
  assert.equal(cancelCost({ ...booking, status: 'pending' }, late), 0)
})
test('advances to tomorrow after closing', () => {
  const late = timestamp(booking.day, '22:00')
  assert.deepEqual(slots({ ...booking, hour: '' }, late), [])
  assert.equal(firstDay({ ...booking, hour: '' }, late), '2026-12-16')
})
