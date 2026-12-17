import { createHash, randomBytes, createCipheriv, createDecipheriv, scryptSync } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const projectId = 'tn-spa-bmt-667'
function validate(rows) {
  assert(Array.isArray(rows) && rows.some(([key]) => key === 'system/guard'))
  const paths = new Set()
  function plain(value) {
    if (value === null || typeof value === 'boolean' || typeof value === 'string') return
    if (typeof value === 'number') return assert(Number.isFinite(value))
    assert(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype,
      'Only plain JSON fields supported')
    Object.values(value).forEach(plain)
  }
  for (const [key, data] of rows) {
    assert(typeof key === 'string' && /^[^/]+\x2f[^/]+$/u.test(key) && !paths.has(key))
    paths.add(key)
    if (key.startsWith('images/') && Buffer.isBuffer(data.bytes)) {
      const {bytes,...meta} = data
      plain(meta)
    } else plain(data)
  }
}
export function seal(rows, password, source = projectId) {
  validate(rows)
  assert(password && password.length >= 16, 'Use a strong BACKUP_PASSWORD of at least 16 characters')
  const salt = randomBytes(16), iv = randomBytes(12)
  const aes = createCipheriv('aes-256-gcm', scryptSync(password,salt,32),iv)
  const images = []
  const packed = rows.map(([key,data]) => {
    if (!key.startsWith('images/') || !Buffer.isBuffer(data.bytes)) return [key,data]
    images.push(key)
    return [key,{...data,bytes:data.bytes.toString('base64')}]
  })
  const body = aes.update(JSON.stringify({ projectId:source, version:2, at:Date.now(), rows:packed, images }))
  return Buffer.concat([salt, iv, body, aes.final(), aes.getAuthTag()])
}
export function openBackup(bytes,password, source = projectId) {
  const aes = createDecipheriv('aes-256-gcm', scryptSync(password,bytes.subarray(0,16),32),bytes.subarray(16,28))
  aes.setAuthTag(bytes.subarray(-16))
  const data = JSON.parse(Buffer.concat([aes.update(bytes.subarray(28,-16)),aes.final()]).toString())
  assert([1,2].includes(data.version) && data.projectId === source)
  if (data.version === 2) {
    const images = new Set(data.images)
    for (const [key,doc] of data.rows) if (images.delete(key)) {
      assert(key.startsWith('images/') && typeof doc.bytes === 'string')
      doc.bytes = Buffer.from(doc.bytes,'base64')
    }
    assert.equal(images.size,0)
  }
  validate(data.rows)
  return data
}
export async function restore(db,target,rows) {
  assert(/^recovery-[a-z0-9]+$/.test(target),'Only recovery-* databases allowed')
  validate(rows)
  assert.equal((await db.listCollections()).length,0,'Target must be empty')
  if (db.databaseId) assert.equal(db.databaseId,target)
  let batch = db.batch(), count = 0, size = 0
  for (const [path,data] of rows) {
    const length = Buffer.isBuffer(data.bytes) ? data.bytes.length : Buffer.byteLength(JSON.stringify(data))
    if (count && (count >= 200 || size + length > 4000000)) {
      await batch.commit()
      batch = db.batch()
      count = size = 0
    }
    batch.create(db.doc(path),data)
    count++
    size += length
  }
  if (count) await batch.commit()
  for (const [path,data] of rows) assert.deepEqual((await db.doc(path).get()).data(),data)
}
export function manifest(rows){
  validate(rows)
  const counts=new Map()
  for(const [key] of rows){
    const group=key.split('/')[0]
    counts.set(group,(counts.get(group)??0)+1)
  }
  return {documents:rows.length,collections:Object.fromEntries([...counts].sort())}
}
async function run([action,file,target]) {
  const password = process.env.BACKUP_PASSWORD
  assert(file && ['export','verify','restore','rehearse'].includes(action) && password?.length >= 16)
  const source = process.env.FIRESTORE_EMULATOR_HOST ? 'demo-tn-recovery' : projectId
  const data = action === 'export' ? null : openBackup(readFileSync(file), password, action==='rehearse'?projectId:source)
  if(action==='verify')return console.log(new Date(data.at),manifest(data.rows))
  if(action==='rehearse'){
    assert(/^127[.]0[.]0[.]1:[0-9]{2,5}$/.test(process.env.FIRESTORE_EMULATOR_HOST??''),'Local emulator required')
    target='recovery-'+randomBytes(8).toString('hex')
  }
  const require = createRequire(new URL('../functions/package.json',import.meta.url))
  const {initializeApp} = require('firebase-admin/app')
  const {getFirestore} = require('firebase-admin/firestore')
  const app = initializeApp({projectId:source})
  if (action === 'restore'||action==='rehearse') {
    await restore(getFirestore(app,target),target,data.rows)
    return console.log('Verified',target,manifest(data.rows))
  }
  const db = getFirestore(app)
  const collections = await db.listCollections()
  const rows = await db.runTransaction(async tx => {
    const result = []
    for (const collection of collections)
      for (const doc of (await tx.get(collection)).docs) result.push([doc.ref.path,doc.data()])
    return result
  },{readOnly:true})
  const bytes = seal(rows,password,source)
  assert.deepEqual(openBackup(bytes,password,source).rows,rows)
  writeFileSync(file,bytes,{flag:'wx',mode:0o600})
  const check={project:source,at:openBackup(bytes,password,source).at,sha256:createHash('sha256').update(bytes).digest('hex')}
  writeFileSync(file+'.check.json',JSON.stringify(check),{flag:'wx',mode:0o600})
  console.log('Saved',rows.length)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await run(process.argv.slice(2))
