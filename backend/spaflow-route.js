import { check } from './auth.js'
import { anyStage } from './group.js'

export async function spaFlowRouting(store, body, now, actor) {
  const business = await store.get('system/business')
  const spas = (business?.spas || []).filter(s => s.active).map(({id,name}) => ({id,name}))
  if (!body) {
    const rows = await store.query('bookings', 'mode', 'EQUAL', 'home')
    return {
      spas,
      bookings: rows.filter(b => !b.paidAt && ['pending','confirmed'].includes(b.status) &&
        !anyStage(b, ['started','finished']))
        .sort((a,b) => b.start_at-a.start_at).slice(0,100)
        .map(b => ({id:b.id,day:b.day,hour:b.hour,name:b.name,spaId:b.spaflowPartnerSpaId??null})),
    }
  }
  check(typeof body.id==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(body.id),400,'Mã đơn không hợp lệ.')
  check(body.spaId===null || spas.some(s=>s.id===body.spaId),400,'Tiệm không còn hoạt động.')
  const path='bookings/'+body.id
  const snap=await store.snapshot(path), b=snap?.data
  check(b?.mode==='home' && !b.paidAt && ['pending','confirmed'].includes(b.status) &&
    !anyStage(b,['started','finished']),409,'Chỉ phân bổ đơn tại nhà chưa bắt đầu hoặc thu tiền.')
  const next={...b,spaflowPartnerSpaId:body.spaId,updated_at:now}
  await store.save([path,next,snap.time],['audit/'+crypto.randomUUID(),{actor,at:now,event:'Phân bổ SpaFlow',ref:body.id},false])
  return {ok:true}
}
