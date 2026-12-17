import { photoWrites } from './firestore.js'
import { check } from './auth.js'
import { mediaKey } from '../src/theme.ts'

function slots(c, visibleOnly = false) {
  const result = [
    [c.theme, 'hero'],
    [c.theme, 'logo'],
  ]
  if(!visibleOnly)for(const v of c.appearanceHistory??[])result.push([v.theme,'hero'],[v.theme,'logo'])
  for (const type of ['services', 'spas', 'staff']) {
    for (const row of c[type]) {
      if (visibleOnly && !row.active) continue
      if (visibleOnly && type === 'spas' && !c.areas.some((a) => a.active && a.id === row.area))
        continue
      if (
        visibleOnly &&
        type === 'staff' &&
        !c.areas.some((a) => a.active && row.areas.includes(a.id))
      )
        continue
      if(type==='services')for(const index of (row.gallery??[]).keys())result.push([row.gallery,index])
      if(type==='spas'){
        result.push([row,'logo'])
        for(const index of (row.gallery??[]).keys())result.push([row.gallery,index])
        for(const p of row.profiles??[])if(!visibleOnly||(!p.removed&&c.staff.some(t=>t.active&&t.id===p.id&&t.spas.includes(row.id))))result.push([p,'image'])
      }
      result.push([row, 'image'])
    }
  }
  return result
}
export function keys(c, visibleOnly = false) {
  return new Set(
    slots(c, visibleOnly)
      .map(([o, k]) => o[k])
      .filter(Boolean),
  )
}

export async function readImage(env, c, key, headers, privateImage = false) {
  const missing = 'Không tìm thấy ảnh.'
  check(mediaKey.test(key) && keys(c, !privateImage).has(key), 404, missing)
  const object = await env.BUCKET.get('images/' + key)
  check(object, 404, missing)
  return new Response(object.body, {
    headers: {
      ...headers,
      'Content-Type': key.endsWith('.png') ? 'image/png' : 'image/jpeg',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': privateImage ? 'private, no-store' : 'public, max-age=60',
    },
  })
}

function decode(value) {
  const error = 'Ảnh không hợp lệ. Hãy chọn lại tệp ảnh.'
  const prefix = /^data:image\/(png|jpeg);base64,/.exec(value)
  check(prefix, 400, error)
  let binary
  try {
    binary = atob(value.slice(prefix[0].length))
  } catch {
    check(false, 400, error)
  }
  check(binary.length <= 1400000, 413, 'Ảnh quá lớn. Hãy chọn ảnh nhỏ hơn.')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i)
  const png = prefix[1] === 'png'
  const signature = png ? [137, 80, 78, 71, 13, 10, 26, 10] : [255, 216, 255]
  check(bytes.length >= 32 && signature.every((b, i) => bytes[i] === b), 400, error)
  if (png) {
    const header = new DataView(bytes.buffer)
    check(
      header.getUint32(12) === 0x49484452 &&
        header.getUint32(16) <= 2048 &&
        header.getUint32(20) <= 2048,
      400,
      error,
    )
  } else check(bytes.at(-2) === 255 && bytes.at(-1) === 217, 400, error)
  return { bytes, key: crypto.randomUUID() + (png ? '.png' : '.jpg') }
}

export async function discardImages(env, ids) {
  if (!ids.length) return
  // A cleanup failure must not report a failed save after the config was committed.
  try {
    await env.BUCKET.delete(ids.map((id) => 'images/' + id))
  } catch {
    console.warn('Could not clean up unused images')
  }
}

// New files are private until the versioned D1 write publishes their random keys.
// A competing editor cannot reattach keys that were removed from that version.
export async function withImages(env, c, old, commit) {
  const previous = keys(old)
  const uploads = []
  const galleries=new Set(c.services.map(s=>s.gallery).filter(Boolean))
  let standard=0
  for (const [owner, field] of slots(c)) {
    const value = owner[field]
    if (value === undefined || value === '') continue
    check(typeof value === 'string', 400, 'Dữ liệu ảnh không hợp lệ.')
    if (mediaKey.test(value) && previous.has(value)) continue
    if(galleries.has(owner))check(value.length<=360000,413,'Ảnh bổ sung vượt dung lượng.')
    else check(++standard<=2,400,'Chỉ lưu tối đa hai ảnh chính mỗi lần.')
    check(uploads.length<8,400,'Quá nhiều ảnh mới.')
    const file = decode(value)
    owner[field] = file.key
    uploads.push(file)
  }
  const json = JSON.stringify(c)
  check(
    new TextEncoder().encode(json).length <= 500000,
    413,
    'Cấu hình vượt quá dung lượng cho phép.',
  )
  check(!uploads.length || env.BUCKET, 503, 'Kho ảnh chưa sẵn sàng. Vui lòng thử lại.')
  if (env.store) {
    const changes = uploads.flatMap(({ key, bytes }) => photoWrites(key, bytes))
    const current = keys(c)
    for (const key of previous)
      if (!current.has(key))
        changes.push(['images/' + key + '-0', null], ['images/' + key + '-1', null])
    // Preserve legacy channels until the first account change. Never trust a channel supplied by an editor.
    for(const previous of old.staff){
      const next=c.staff.find(t=>t.id===previous.id)
      const from=previous.active?previous.loginEmail:''
      const to=next?.active?next.loginEmail:''
      if(next){
        delete next.pushGeneration
        if(previous.pushGeneration)next.pushGeneration=previous.pushGeneration
      }
      if((from||'')===(to||''))continue
      if(next)next.pushGeneration=crypto.randomUUID()
      changes.push(['pushDevices/tech-'+previous.id+(previous.pushGeneration?'-'+previous.pushGeneration:''),null])
      changes.push(['audit/'+crypto.randomUUID(),{actor:env.OWNER_EMAIL||'Quản trị',ref:'KTV-'+previous.id,at:Date.now(),
        event:(to?from?'Đổi email':'Cấp quyền':'Thu hồi quyền')+' · '+previous.name+' · '+(from||'—')+' → '+(to||'—')},false])
    }
    for(const t of c.staff.filter(t=>!old.staff.some(s=>s.id===t.id))){
      delete t.pushGeneration
      if(t.active&&t.loginEmail)changes.push(['audit/'+crypto.randomUUID(),{actor:env.OWNER_EMAIL||'Quản trị',ref:'KTV-'+t.id,at:Date.now(),event:'Cấp quyền · '+t.name+' · '+t.loginEmail},false])
    }
    const config = { ...c, version: old.version + 1 }
    await env.store.save(['system/business', config], ...changes)
    return config
  }
  const written = []
  try {
    for (const { key, bytes } of uploads) {
      await env.BUCKET.put('images/' + key, bytes)
      written.push(key)
    }
    const result = await commit(json)
    const current = keys(c)
    await discardImages(
      env,
      [...previous].filter((key) => !current.has(key)),
    )
    return result
  } catch (e) {
    await discardImages(env, written)
    throw e
  }
}
