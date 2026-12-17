import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { dateOptions, timestamp } from '../src/booking.ts'
import { runScheduledReminders } from '../backend/worker.js'

test('paid spa visit, private reminders, rebooking, fee changes and financial reconciliation', async t => {
  const { env, call, user } = await fixture(t)
  env.FIREBASE_WEB = config
  const sent = []
  env.messaging = { send: async m => sent.push(m) }
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const owner = await user('owner')
  const guest = await user('guest')
  const other = await user('other')
  async function request(path, token, body, status = 200) {
    const result = await call(path, token, body)
    assert.equal(result.status, status, path + ' ' + JSON.stringify(result.data.error))
    return result.data
  }
  const ops = (path, data) => request('/ops/' + path, owner, data)
  let c = await ops('config')
  assert.equal(c.returnFee, 5)
  const week = { open:'09:00', close:'18:00', active:true, week:[0,1,2,3,4,5,6], off:[], shifts:[], services:[0], phone:'' }
  c.spas = [0,1].map(id => ({...week,id,name:'Spa ' + id,address:'Địa chỉ thử',area:0,rooms:3,share:20}))
  c.staff = [0,1].map(id => ({...week,id,name:'KTV ' + id,areas:[0],spas:[0,1],home:true,share:70,years:2,bio:'',lat:12.684,lng:108.08}))
  c.services[0].spa[0] = 500000
  c = await ops('config',c)
  const days = dateOptions(Date.now(), 32)
  async function book(spaId, techId, token = guest) {
    const body = {version:c.version,terms:'2026-12-v2',requestKey:crypto.randomUUID(),mode:'spa',spaId,techId,
      price:500000,day:days[3],hour:'10:00',area:c.areas[0].name,service:0,duration:60,name:'Khách thử',phone:'0900000000',returnFee:0}
    const {id} = await request('/bookings',token,body,201)
    await ops(id,{status:'confirmed',techId,spaId})
    const row = await store.get('bookings/'+id)
    assert.equal(row.detail.techId,techId)
    assert.equal(row.detail.spaId,spaId)
    return id
  }
  async function pay(id) {
    const key = 'bookings/'+id
    await store.commit([[key,{...await store.get(key),start_at:Date.now()-3601000,end_at:Date.now()-1000}]])
    await ops(id+'/collect',{amount:500000,tip:10000,holder:'platform'})
    const r = await store.get('receipts/'+id)
    return [r.tech_amount,r.spa_amount,r.platform]
  }
  const first = await book(0,0)
  const path = '/bookings/'+first+'/reminder'
  await request(path,guest,{day:days[1]},404)
  assert.deepEqual(await pay(first),[360000,100000,50000])
  await request(path,guest,{day:days[1]},409)
  await request('/push',guest,{action:'enable',token:'x'.repeat(140)})
  await request(path,other,{day:days[1]},404)
  await request(path,guest,{day:days[31]},400)
  await request(path,guest,{day:days[1]})
  await request(path,guest,{day:days[2]})
  const tick = day => runScheduledReminders(env,timestamp(day,'09:03'))
  await tick(days[1])
  assert.equal(sent.length,0)
  await request(path,guest,{day:null})
  await tick(days[2])
  assert.equal(sent.length,0)
  await request(path,guest,{day:days[1]})
  assert.equal((await request('/bookings',guest))[0].remindDay,days[1])
  await tick(days[1])
  await tick(days[1])
  assert.equal(sent.length,1)
  assert.ok((await store.query('audit')).some(x=>x.ref===first&&x.event.includes('Nhắc đặt lại')))
  assert.ok(sent[0].data.link.endsWith('?history=1&rebook='+first))
  await request(path,guest,{day:days[1]})
  const second = await book(0,0)
  sent.length = 0
  await tick(days[1])
  assert.equal(sent.length,0)
  await request('/ops/config',owner,{...c,returnFee:51},400)
  c = await ops('config',{...c,returnFee:8})
  assert.deepEqual(await pay(second),[260000,225000,25000])
  assert.deepEqual(await pay(await book(0,1)),[260000,210000,40000])
  assert.deepEqual(await pay(await book(1,0)),[360000,100000,50000])
  assert.deepEqual(await pay(await book(0,0,other)),[360000,100000,50000])
  c.spas[0].returnTrialStart = days[1]
  c = await ops('config',c)
  assert.deepEqual(await pay(await book(0,0)),[360000,100000,50000])
})
