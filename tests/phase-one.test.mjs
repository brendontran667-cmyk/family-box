import { expirePending } from '../backend/orders.js'
import { quoteBooking } from '../backend/promotions.js'
import { candidates } from '../backend/matching.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { reminders, validRunner } from '../backend/reminders.js'
import { dateOptions } from '../src/booking.ts'

test('group shift, reassignment, rescheduling, collision, notifications, desk receipt and split', async (t) => {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const owner = await user('owner'),
    ana = await user('ana'),
    guest = await user('guest'),
    other = await user('other')
  const ops = (path, body) => call('/ops/' + path, owner, body)
  const team = async (body, code = 200, token = ana) => {
    const r = await call('/team', token, body)
    assert.equal(r.status, code, JSON.stringify(r.data))
    return r.data
  }
  const c = (await ops('config')).data
  c.staff = ['ana', 'other'].map((name, id) => ({
    id,
    name,
    loginEmail: name + '@example.test',
    open: '09:00',
    close: '18:00',
    active: true,
    week: [0, 1, 2, 3, 4, 5, 6],
    off: [],
    services: [0],
    home: true,
    lat: 12.684,
    lng: 108.08,
    areas: [0],
    share: id ? 40 : 68,
    spas: [],
    shifts: [],
    years: 2,
    phone: '',
    bio: '',
  }))
  const set = await ops('config', c)
  assert.equal(set.status, 200, JSON.stringify(set.data))
  const day = dateOptions(Date.now())[1]
  await call('/identity', guest, {})
  const book = await call('/bookings', guest, {
    version: (await team()).version,
    terms: '2026-12-v2',
    requestKey: crypto.randomUUID(),
    mode: 'home',
    area: 'TP. Buôn Ma Thuột',
    service: 0,
    duration: 60,
    price: 960000, partySize: 2, techId: 1,
    day,
    hour: '10:00',
    name: 'Guest',
    phone: '0900000000',
    address: 'Địa chỉ thử',
  })
  assert.equal(book.status, 201, JSON.stringify(book.data))
  const id = book.data.id,
    key = 'bookings/' + id
  const assign = async () => {
    const r = await ops(id, { status: 'confirmed', techId: 0 })
    assert.equal(r.status, 200, JSON.stringify(r.data))
  }
  const sent = []
  env.messaging = { send: async data => sent.push(data.token) }
  await store.commit([0,1].map(i => ['pushDevices/tech-' + i, {devices:['phone' + i]}]))
  await assign()
  assert.deepEqual(sent.sort(), ['phone0','phone1'])
  const holds = () => store.query('holds','booking','EQUAL',id)
  assert.equal((await holds()).length, 1)
  const job = async token => (await team(undefined,200,token)).orders[0]
  const act = async (action,token,extra={},code=200) =>
    team({action,id,revision:(await job(token)).revision,...extra},code,token)
  assert.equal((await job(other)).stage,'offered')
  await act('accepted',other)
  assert.equal((await job(ana)).stage,'offered')
  assert.equal((await job(other)).stage,'accepted')
  for (const approve of [false,true]) {
    const response = await call('/bookings/'+id+'/move',guest,{ day,hour:'14:00' })
    assert.equal(response.status,200,JSON.stringify(response.data))
    assert.equal((await holds()).length,3)
    const ref = (await store.get(key)).change.ref
    assert.equal((await ops(id+'/move',{ref,approve})).status,200)
    assert.equal((await holds()).length,1)
    assert.equal((await holds())[0].start_at,(await store.get(key)).start_at)
    assert.equal((await store.get(key)).hour,approve?'14:00':'10:00')
  }
  assert.equal((await job(other)).stage,'offered')
  const now = Date.now()
  await store.commit([[key,{...await store.get(key),start_at:now+1000,end_at:now+3601000}]])
  sent.length=0
  env.messaging.send=async data=>{if(data.token==='phone1')throw Error('offline');sent.push(data.token)}
  await assert.rejects(reminders({...env,store},now),{status:503})
  env.messaging.send=async data=>sent.push(data.token)
  await reminders({...env,store},now)
  await reminders({...env,store},now)
  assert.deepEqual(sent,['phone0','phone1'])
  for (const token of [ana,other])
    for (const action of ['accepted','arrived','started']) {
      const codes=(await call('/bookings',guest)).data.find(b=>b.id===id).startCodes
      await act(action,token,{code:codes[0]?.code})
    }
  await store.commit([[key,{...await store.get(key),start_at:now-3601000,end_at:now-1000}]])
  await act('finished',other,{payment:'tech',amount:960000,tip:5},400)
  for (const token of [ana,other]) await act('finished',token,{payment:'platform'})
  const collect = holder => ops(id+'/collect',{holder,amount:960000,tip:5})
  assert.equal((await collect('tech')).status,400)
  assert.equal((await collect('spa')).status,400)
  assert.equal((await collect('platform')).status,200)
  assert.equal((await collect('platform')).status,409)
  assert.equal((await team()).income[0].amount,326403)
  assert.equal((await team(undefined,200,other)).income[0].amount,326402)
  const spa = {...c.staff[0],rooms:2,area:0,address:'Spa'}
  c.spas=[spa]
  c.staff.forEach(x=>x.spas=[0])
  const b={mode:'spa',day,hour:'14:00',duration:60,service:0,partySize:2}
  assert.equal(candidates(c,b,[],null,0).length,2)
  assert.equal(candidates(c,b,[{mode:'spa',spaId:0,start_at:0,end_at:9e15}],null,0).length,0)
})

test('points are redeemed in whole blocks and expired requests refund only once', async t => {
  const { env } = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env,store)
  const now = Date.now()
  const id = crypto.randomUUID()
  await store.commit([
    ['customers/test',{points:500}],
    ['promotions/TEST',{type:'fixed',value:464999,uses:1,active:true}],
    ['bookings/'+id,{id,customer:'test',status:'pending',start_at:now,detail:{promoCode:'TEST',pointsUsed:100}}],
    ['holds/'+id,{id,booking:id}],
  ])
  const quote = await quoteBooking({...env,store},'test',{
    mode:'home',service:0,duration:60,area:'TP. Buôn Ma Thuột',day:dateOptions(now)[1],
    pointsUse:500,promoCode:'TEST',
  },now)
  assert.equal(quote.total,5001)
  assert.equal(quote.pointsUsed,100)
  await expirePending(store,now)
  await expirePending(store,now)
  assert.equal((await store.get('customers/test')).points,600)
  assert.equal((await store.get('promotions/TEST')).uses,0)
  assert.ok(!await store.get('holds/'+id))
  assert.equal((await store.get('bookings/'+id)).status,'declined')
})

import { openBackup, restore, seal } from '../scripts/firestore-backup.mjs'
test('encrypted snapshot round trip, integrity, isolated restore and overwrite prevention', async () => {
  const password = crypto.randomUUID()
  const rows = [['system/guard',{revision:10}],['images/sample-0',{parts:1,bytes:Buffer.from([0,255,72])}],['bookings/xyz',{name:'Mẫu',detail:{ids:[1,2]}}]]
  const bytes = seal(rows,password)
  const rehearsal = seal(rows,password,'demo-tn-recovery')
  assert.throws(()=>openBackup(rehearsal,password))
  assert.deepEqual(openBackup(rehearsal,password,'demo-tn-recovery').rows,rows)
  const docs = new Map()
  const db = {
    listCollections: async () => [...docs.keys()],
    batch: () => ({create:(ref,data) => docs.set(ref.path,data),commit:async()=>{}}),
    doc: path => ({path,get:async()=>({data:()=>docs.get(path)})}),
  }
  await assert.rejects(restore(db,'(default)',rows))
  await restore(db,'recovery-test',openBackup(bytes,password).rows)
  assert.deepEqual([...docs],rows)
  await assert.rejects(restore(db,'recovery-test',rows))
  bytes[30] ^= 1
  assert.throws(()=>openBackup(bytes,password))
})
