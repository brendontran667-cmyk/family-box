import test from 'node:test'
import assert from 'node:assert/strict'
import { mismatch, debts, totals, readiness } from '../backend/daily.js'
import { calendarEntry, favoritesFromVisits } from '../src/personal.ts'
test('3A cash accounts for prepaid value, splits, partial payments and deadlines', () => {
  const r = {
    centralized: true,
    booking: 'A',
    holder: 'platform',
    amount: 100,
    tip: 5,
    prepaid: 60,
    tech_amount: 65,
    spa_amount: 30,
    platform: 10,
    due: 1,
    splits: [
      { techId: 1, commission: 30, tip: 3 },
      { techId: 2, commission: 30, tip: 2 },
    ],
    transfers: [{ party: 'tech', techId: 1, amount: 10 }],
  }
  assert.equal(totals([r]).cash, 45)
  assert.equal(mismatch(r), false)
  assert.deepEqual(
    debts([r], 2).map((d) => d.due),
    [32, 30, 23],
  )
  assert.equal(mismatch({ ...r, platform: 20 }), true)
  assert.equal(mismatch({ ...r, transfers: [{ party: 'tech', techId: 1, amount: 34 }] }), true)
  assert.equal(mismatch({ ...r, settled_at: 2 }), true)
})
test('3A readiness detects missing staff data and unavailable services', () => {
  const rows = readiness({
    services: [],
    staff: [{ active: true, spas: [] }],
    spas: [{ services: [], active: true }],
    areas: [],
  })
  assert.deepEqual(rows[0].missing, ['ảnh', 'tài khoản', 'lịch làm việc', 'dịch vụ'])
  assert.ok(
    rows[1].missing.includes('tọa độ') &&
      rows[1].missing.includes('phòng') &&
      rows[1].missing.includes('dịch vụ đang mở'),
  )
})
test('3A ICS uses Vietnam time, folds UTF-8, excludes private fields and cancelled visits', () => {
  const b = {
    id: 'abc',
    day: '2030-01-01',
    hour: '08:00',
    duration: 90,
    status: 'confirmed',
    label: 'Trị liệu'.repeat(12) + '\nATTENDEE:x',
    phone: 'private',
  }
  const text = calendarEntry(b, 1)
  assert.match(text, /DTSTART:20300101T010000Z/)
  assert.match(text, /DTEND:20300101T023000Z/)
  assert.ok(text.split('\r\n').every((x) => Buffer.byteLength(x) <= 75))
  assert.doesNotMatch(text, /private|\r\nATTENDEE:/)
  assert.equal(calendarEntry({ ...b, status: 'cancelled' }, 1), '')
})
test('3A recommendations use only completed visits and related services', () => {
  const b = { paidAt: 1, status: 'confirmed', service: 1 }
  assert.deepEqual(
    favoritesFromVisits(
      [b, { ...b, paidAt: 0, service: 2 }],
      [{ category: 'a' }, { category: 'a' }, { category: 'b' }],
    ),
    [1, 0],
  )
})

import {listWaitlist,notifyWaitlist} from '../backend/waitlist.js'
test('3A waiting list retains venue, party and therapist and skips unavailable services',async()=>{
 const row={id:'a',expires_at:100,techId:1,spaId:2,partySize:3,mode:'spa',service:0}
 const store={query:async()=>[row],get:async()=>({areas:[],services:[],accepting:true})}
 const [item]=await listWaitlist(store,'me',1)
 assert.deepEqual([item.spaId,item.techId,item.partySize],[2,1,3])
 assert.deepEqual(await notifyWaitlist({store},1),{checked:1,sent:0})
 assert.deepEqual(await listWaitlist(store,'me',101),[])
})
