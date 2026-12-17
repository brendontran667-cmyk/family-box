const check = (ok, status, message) => {
  if (!ok) throw Object.assign(new Error(message), { status })
}
const stale = 'Dữ liệu vừa thay đổi. Hãy tải lại và thử lại.'
const conflict = () => Object.assign(new Error(stale), { status: 409 })
const updateTag = (snapshot) =>
  snapshot.updateTime
    ? `${snapshot.updateTime.seconds}_${snapshot.updateTime.nanoseconds}`
    : null

export function adminFirestore(db) {
  const ref = (path) => db.doc(path)
  async function snapshot(path) {
    const doc = await ref(path).get()
    return doc.exists ? { data: doc.data(), time: updateTag(doc) } : null
  }
  const get = async (path) => (await snapshot(path))?.data
  async function query(collection, field, op, value, maximum) {
    let q = db.collection(collection)
    if (field) {
      const operator = { EQUAL: '==', GREATER_THAN: '>', GREATER_THAN_OR_EQUAL: '>=', LESS_THAN_OR_EQUAL: '<=' }[op]
      check(operator, 400, 'Điều kiện truy vấn không hợp lệ.')
      q = q.where(field, operator, value)
    }
    if(maximum) q=q.limit(maximum)
    return (await q.get()).docs.map((doc) => doc.data())
  }
  async function commit(changes) {
    return db.runTransaction(async (tx) => {
      const checked = changes.filter(([, , condition]) => condition !== undefined)
      const refs = checked.map(([path]) => ref(path))
      const current = refs.length ? await tx.getAll(...refs) : []
      checked.forEach(([, , condition], i) => {
        const doc = current[i]
        if (condition === false && doc.exists) throw conflict()
        if (condition === true && !doc.exists) throw conflict()
        if (typeof condition === 'string' && (!doc.exists || updateTag(doc) !== condition))
          throw conflict()
      })
      for (const [path, data] of changes) {
        if (data === null) tx.delete(ref(path))
        else tx.set(ref(path), data)
      }
    })
  }
  let fence
  async function begin() {
    fence = await snapshot('system/guard')
    check(fence, 503, 'Hệ thống đang chuyển dữ liệu. Vui lòng thử lại.')
  }
  async function save(...changes) {
    check(fence, 503, 'Thiếu phiên cập nhật.')
    const guard = fence
    await commit([
      ['system/guard', { revision: guard.data.revision + 1 }, guard.time],
      ...changes,
    ])
    fence = null
  }
  async function rate(id, maximum, ms, now) {
    const document = ref('limits/' + id)
    await db.runTransaction(async (tx) => {
      const old = await tx.get(document)
      const previous = old.data()
      const row =
        previous?.expires_at > now
          ? { hits: previous.hits + 1, expires_at: previous.expires_at }
          : { hits: 1, expires_at: now + ms }
      check(row.hits <= maximum, 429, 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau ít phút.')
      tx.set(document, row)
    })
  }
  return { get, query, commit, begin, save, rate, snapshot }
}
