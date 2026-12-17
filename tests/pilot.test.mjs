import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { fixture, config } from './firebase-fixture.mjs'
import { firestore } from '../backend/firestore.js'
import { importLegacy } from '../backend/migrate.js'
import { dateOptions } from '../src/booking.ts'
import { outstanding } from '../backend/settlements.js'

test('12 bookings across two spas and home, from customer request through review and settlement', async t => {
  const {env, call, user, docs} = await fixture(t)
  env.FIREBASE_WEB = config
  const store = firestore(env)
  await importLegacy(env, store)
  env.DB = null
  const owner = await user('owner')
  async function request(path, auth, data, status = 200) {
    const result = await call(path, auth, data)
    assert.equal(result.status, status, path + ' ' + JSON.stringify(result.data))
    return result.data
  }
  const ops = (path, data) => request('/ops/' + path, owner, data)
  const c = await ops('config')
  const week = { open:'09:00', close:'18:00', active:true, week:[0,1,2,3,4,5,6], off:[], shifts:[], services:[0], phone:'' }
  c.spas = [0,1].map(id => ({...week,id,name:'Spa ' + id,address:'Địa chỉ thử',area:0,rooms:id ? 12 : 3,share:id ? 25 : 30}))
  c.staff = Array.from({length:8}, (_,id) => ({
    ...week,id,name:'KTV ' + id,loginEmail:'member'+id+'@example.test',areas:[0],
    spas:[id < 4 ? 0 : 1], home:true, share:70, years:2, bio:'', lat:12.684, lng:108.08,
  }))
  const {version} = await ops('config', c)
  const accounts = await Promise.all(c.staff.map(x => user('member'+x.id)))
  const totals = { orders:0, reviews:0, amount:0, tip:0, points:0 }
  for (let i=0;i<12;i++) {
    const guest = await user('customer'+i)
    await request('/identity',guest,{})
    const mode = i>=8 ? 'home' : 'spa'
    const spaId = i>=8 ? null : Math.floor(i/4)
    const partySize = [1,2,3,3,1,2,3,4,1,2,3,4][i]
    const techId = spaId === 1 ? 4 : 0
    const price = c.services[0][mode][0] * partySize
    const day = dateOptions(Date.now())[1+Math.floor(i/3)]
    const body = { version,terms:'2026-12-v2',requestKey:crypto.randomUUID(),mode,spaId,techId,
      partySize,price,day,hour:['10:00','12:00','16:00'][i%3],area:c.areas[0].name,
      service:0,duration:60,name:'Khách thử',phone:'0900000000',address:'Địa chỉ thử' }
    if (i === 0) await request('/bookings',guest,{...body,partySize:4,price:price*4},409)
    const {id} = await request('/bookings',guest,body,201)
    await ops(id,{status:'confirmed',techId,spaId})
    const key = 'bookings/'+id
    const assigned = (await store.get(key)).detail.groupAssignments
    assert.equal(new Set(assigned.map(x=>x.techId)).size,partySize)
    for(const x of assigned) if(spaId != null) assert.ok(c.staff[x.techId].spas.includes(spaId))
    // Move only this fixture's simulated service window, keeping real session tokens valid.
    const now = Date.now()
    await store.commit([[key,{...await store.get(key),start_at:now+1000,end_at:now+3601000}]])
    async function act(action) {
      for(const x of assigned) {
        const auth = accounts[x.techId]
        const job = (await request('/team',auth)).orders.find(b=>b.id===id)
        const code=action==='started'?(await request('/bookings',guest)).find(b=>b.id===id).startCodes.find(c=>c.techId===x.techId).code:undefined
        await request('/team',auth,{id,revision:job.revision,action,payment:'platform',code})
      }
    }
    for(const action of ['accepted','travel','arrived','started']) await act(action)
    await store.commit([[key,{...await store.get(key),start_at:now-3601000,end_at:now-1000}]])
    await act('finished')
    const tip = 10001+i
    await ops(id+'/collect',{amount:price,tip,holder:'platform'})
    for(const x of assigned) await request('/bookings/'+id+'/review',guest,{
      techId:x.techId,stars:5,again:true,comment:'Dữ liệu diễn tập',
      scores:{skill:5,attitude:5,hygiene:5,punctuality:5},
    })
    const receipt = () => store.get('receipts/'+id)
    const r = await receipt()
    assert.equal(r.reviews.length,partySize)
    assert.equal(r.tech_amount+r.spa_amount+r.platform,price+tip)
    assert.equal(r.tech_amount,Math.round(price*0.7)+tip)
    for(const party of ['tech','spa','platform']) {
      const amount = outstanding(r,party)
      if(party==='tech' && r.splits.length){
        for(const x of r.splits) await ops(id+'/settle',{amount:x.commission+x.tip,party,techId:x.techId,reference:id+'-'+x.techId})
        continue
      }
      if(amount) await ops(id+'/settle',{amount,party,reference:id+'-'+party})
    }
    assert.ok((await receipt()).settled_at)
    const profile = await store.get('customers/'+(await store.get(key)).customer)
    assert.equal(profile.points,Math.floor(price/10000))
    totals.orders++; totals.reviews+=partySize; totals.amount+=price; totals.tip+=tip; totals.points+=profile.points
  }
  assert.equal((await store.query('receipts')).length,12)
  t.diagnostic(JSON.stringify(totals))
  if (process.env.PILOT_FIXTURE) {
    const rows = []
    for (const path of docs.keys()) if (!path.startsWith('limits/')) rows.push([path,await store.get(path)])
    writeFileSync(process.env.PILOT_FIXTURE,JSON.stringify(rows),{flag:'wx',mode:0o600})
  }
})
