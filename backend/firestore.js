import { check } from './auth.js'
import { serverIdentity, webConfig } from './firebase.js'

function value(x) {
  if (x == null) return { nullValue: null }
  if (typeof x === 'boolean') return { booleanValue: x }
  if (typeof x === 'number')
    return Number.isSafeInteger(x) ? { integerValue: String(x) } : { doubleValue: x }
  if (typeof x === 'string') return { stringValue: x }
  if (x instanceof Uint8Array) {
    let raw = ''
    for (let i = 0; i < x.length; i += 32768)
      raw += String.fromCharCode(...x.subarray(i, i + 32768))
    return { bytesValue: btoa(raw) }
  }
  if (Array.isArray(x)) return { arrayValue: { values: x.map(value) } }
  return { mapValue: { fields: fields(x) } }
}
function fields(data) {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, x]) => x !== undefined)
      .map(([k, x]) => [k, value(x)]),
  )
}
function decode(v) {
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(decode)
  if (v.mapValue) return unpack(v.mapValue)
  if (v.bytesValue !== undefined) return Uint8Array.from(atob(v.bytesValue), (s) => s.charCodeAt(0))
  if (v.integerValue !== undefined) return Number(v.integerValue)
  return v.stringValue ?? v.doubleValue ?? v.booleanValue ?? null
}
function unpack(doc) {
  return Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, decode(v)]))
}
const stale = 'Dữ liệu vừa thay đổi. Hãy tải lại và thử lại.'
export function firestore(env) {
  const root = 'projects/' + webConfig(env).projectId + '/databases/(default)/documents'
  async function call(suffix, body) {
    const { token } = await serverIdentity(env)
    const res = await fetch('https://firestore.googleapis.com/v1/' + root + suffix, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12000),
    })
    if (!body && res.status === 404) return null
    const result = await res.json()
    if (!res.ok || result.error) {
      const code = result.error?.status
      if (['ABORTED', 'ALREADY_EXISTS', 'FAILED_PRECONDITION'].includes(code))
        check(false, 409, stale)
      console.error('Firestore', res.status, code)
      throw new Error('Firestore unavailable')
    }
    return result
  }
  async function snapshot(path) {
    const doc = await call('/' + path)
    if (!doc) return null
    return { data: unpack(doc), time: doc.updateTime }
  }
  const get = async (path) => (await snapshot(path))?.data
  async function query(collection, field, op, x) {
    const structuredQuery = { from: [{ collectionId: collection }] }
    if (field)
      structuredQuery.where = op==='IS_NULL'
        ? {unaryFilter:{field:{fieldPath:field},op}}
        : { fieldFilter: { field: { fieldPath: field }, op, value: value(x) } }
    const results = await call(':runQuery', { structuredQuery })
    if (!Array.isArray(results) || results.some((r) => r.error)) throw new Error('Incomplete query')
    return results.filter((r) => r.document).map((r) => unpack(r.document))
  }
  async function commit(changes) {
    const writes = changes.map(([path, data, condition]) => {
      const name = root + '/' + path
      const w = data === null ? { delete: name } : { update: { name, fields: fields(data) } }
      if (condition !== undefined)
        w.currentDocument =
          typeof condition === 'boolean' ? { exists: condition } : { updateTime: condition }
      return w
    })
    await call(':commit', { writes })
  }
  // One optimistic concurrency fence covers all business mutations, including
  // queries across bookings. Concurrent edits cannot overbook or reuse a price.
  let fence
  async function begin() {
    fence = await snapshot('system/guard')
    check(fence, 503, 'Hệ thống đang chuyển dữ liệu. Vui lòng thử lại.')
  }
  async function save(...changes) {
    check(fence, 503, 'Thiếu phiên cập nhật.')
    await commit([['system/guard', { revision: fence.data.revision + 1 }, fence.time], ...changes])
    fence = null
  }
  async function rate(id, maximum, ms, now) {
    const path = 'limits/' + id
    for (let i = 0; i < 4; i++) {
      const old = await snapshot(path)
      const row =
        old?.data.expires_at > now
          ? { hits: old.data.hits + 1, expires_at: old.data.expires_at }
          : { hits: 1, expires_at: now + ms }
      check(row.hits <= maximum, 429, 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau ít phút.')
      try {
        await commit([[path, row, old?.time ?? false]])
        return
      } catch (e) {
        if (e.status !== 409) throw e
      }
    }
    check(false, 429, 'Hãy thử lại sau ít phút.')
  }
  return { get, query, commit, begin, save, rate, snapshot }
}

const chunkSize = 700000
export function photoWrites(key, bytes) {
  const parts = Math.ceil(bytes.length / chunkSize)
  check(parts >= 1 && parts <= 2, 413, 'Ảnh quá lớn.')
  return Array.from({ length: parts }, (_, i) => [
    'images/' + key + '-' + i,
    { parts, bytes: bytes.slice(i * chunkSize, (i + 1) * chunkSize) },
    false,
  ])
}
export function photos(store) {
  return {
    async get(path) {
      const first = await store.get(path + '-0')
      if (!first) return null
      if (first.parts === 1) return { body: first.bytes }
      const last = await store.get(path + '-1')
      if (!last) return null
      const body = new Uint8Array(first.bytes.length + last.bytes.length)
      body.set(first.bytes)
      body.set(last.bytes, first.bytes.length)
      return { body }
    },
  }
}
