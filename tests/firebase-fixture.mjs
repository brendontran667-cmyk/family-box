import assert from 'node:assert/strict'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { database } from './db.mjs'
import worker from '../backend/worker.js'

const projectId = 'tn-spa-bmt-667'
const host = 'https://spa.example.test'
const options = { projectId, apiKey: 'test' }
const config = JSON.stringify(options)
const serviceId = 'o0Elew4L5xZAn9CPgwNx1P882eU2'
const actor = (s) => s.padEnd(28, 'x')

const keys = generateKeyPair('RS256')
async function fixture(t) {
  const { publicKey, privateKey } = await keys
  const jwk = { ...(await exportJWK(publicKey)), kid: 'one', alg: 'RS256' }
  const docs = new Map(),
    users = new Map()
  let revision = 0
  const getPath = (name) => name.split('/documents/')[1]
  const number = (v) => v?.stringValue ?? Number(v?.integerValue)
  const env = database()
  const user = async (name, verified = true, provider='password') => {
    const email = name + '@example.test'
    const id = actor(name)
    const token = await new SignJWT({
      jti:crypto.randomUUID(),
      email,
      auth_time: Math.floor(Date.now() / 1000),
      email_verified: verified,
      firebase: { sign_in_provider: provider },
    })
      .setAudience(projectId)
      .setIssuer('https://securetoken.google.com/' + projectId)
      .setSubject(id)
      .setIssuedAt()
      .setExpirationTime('1h')
      .setProtectedHeader({ alg: 'RS256', kid: 'one' })
      .sign(privateKey)
    users.set(token, { email, localId: id, emailVerified: verified })
    return token
  }
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const path = String(url)
    if (path.includes('googleapis.com/service_accounts/')) return Response.json({ keys: [jwk] })
    const data = opts.body ? JSON.parse(opts.body) : null
    if (path === 'https://api.resend.com/emails') {
      env.mail.push({ data, key: opts.headers['Idempotency-Key'] })
      return Response.json({}, { status: env.failMail ? 429 : 200 })
    }
    if (path.includes('accounts:lookup')) return Response.json({ users: [users.get(data.idToken)] })
    if (path.includes('accounts:signInWithPassword'))
      return Response.json({ localId: serviceId, idToken: 'test' })
    assert.ok(path.startsWith('https://firestore.googleapis.com/'))
    if (path.endsWith(':commit')) {
      for (const w of data.writes) {
        const before = docs.get(getPath(w.update?.name || w.delete))
        const pre = w.currentDocument
        if (
          pre &&
          (pre.updateTime ? pre.updateTime !== before?.updateTime : pre.exists !== !!before)
        )
          return Response.json({ error: { status: 'FAILED_PRECONDITION' } }, { status: 409 })
      }
      for (const w of data.writes) {
        if (w.delete) docs.delete(getPath(w.delete))
        else docs.set(getPath(w.update.name), { ...w.update, updateTime: 'test-' + ++revision })
      }
      return Response.json({})
    }
    if (path.endsWith(':runQuery')) {
      const q = data.structuredQuery
      const f = q.where?.fieldFilter
      const rows = [...docs.entries()].filter(([k, r]) => {
        if (!k.startsWith(q.from[0].collectionId + '/')) return false
        if (q.where?.unaryFilter?.op==='IS_NULL')
          return r.fields[q.where.unaryFilter.field.fieldPath]?.nullValue===null
        if (!f) return true
        const n = number(r.fields[f.field.fieldPath]),
          v = number(f.value)
        if (f.op === 'LESS_THAN_OR_EQUAL') return n <= v
        return f.op === 'EQUAL' ? n === v : f.op === 'GREATER_THAN' ? n > v : n >= v
      })
      return Response.json(rows.map(([, document]) => ({ document })))
    }
    const d = docs.get(getPath(path))
    return d ? Response.json(d) : Response.json({}, { status: 404 })
  })
  async function call(path, session, body) {
    const res = await worker.fetch(
      new Request(host + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Origin: host,
          'Content-Type': 'application/json',
          'X-FamilyBox-Session': session || '',
          'oai-authenticated-user-email': env.OWNER_EMAIL,
          'oai-authenticated-user-id': 'owner',
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    )
    return { status: res.status, data: await res.json() }
  }
  return { env, call, user, docs, users }
}
export { fixture, actor, config }
