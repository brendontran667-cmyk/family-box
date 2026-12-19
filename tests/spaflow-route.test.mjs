import test from 'node:test'
import assert from 'node:assert/strict'
import { spaFlowRouting } from '../backend/spaflow-route.js'
const id='12345678-1234-1234-1234-123456789abc'
function fake(patch={}){
 const booking={id,mode:'home',status:'confirmed',detail:{},...patch}
 const writes=[]
 return {booking,writes,async get(){return {spas:[{id:1,name:'Spa',active:true},{id:2,active:false}]}},
  async query(){return [booking]},async snapshot(){return {data:booking,time:'version'}},
  async save(...items){writes.push(...items)}}
}
test('routes only active spas before service starts or payment',async()=>{
 const store=fake()
 await spaFlowRouting(store,{id,spaId:1},100,'owner')
 assert.equal(store.writes[0][1].spaflowPartnerSpaId,1)
 assert.equal(store.writes[0][2],'version')
 await assert.rejects(()=>spaFlowRouting(fake({paidAt:123}),{id,spaId:1},100,'owner'))
 await assert.rejects(()=>spaFlowRouting(fake({progress:'started'}),{id,spaId:1},100,'owner'))
 await assert.rejects(()=>spaFlowRouting(fake(),{id,spaId:2},100,'owner'))
 await assert.rejects(()=>spaFlowRouting(fake({mode:'spa'}),{id,spaId:1},100,'owner'))
})
