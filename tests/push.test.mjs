import test from 'node:test'
import assert from 'node:assert/strict'
import { createECDH, randomBytes, createDecipheriv, hkdfSync } from 'node:crypto'
import { broadcast, pushSettings, validEndpoint } from '../backend/push.js'
import { assets } from '../pwa/assets.mjs'
import { jwtVerify, importJWK } from 'jose'

test('both install targets have the correct relative start URL and PNG sizes', () => {
  for (const admin of [true, false]) {
    const files = assets(admin)
    const prefix = admin ? 'admin-' : ''
    const manifest = JSON.parse(files[prefix + 'app.webmanifest'])
    assert.equal(manifest.start_url, admin ? './admin' : './')
    for (const icon of manifest.icons) {
      const n = Number(icon.sizes.split('x')[0])
      assert.equal(files[icon.src].readUInt32BE(16), n)
      assert.equal(files[icon.src].readUInt32BE(20), n)
    }
    assert.match(String(files[prefix + 'sw.js']), /notificationclick/)
  }
})

test('allow only browser push destinations', () => {
  for (const url of [
    'https://web.push.apple.com/test',
    'https://updates.push.services.mozilla.com/wpush/v2/example',
    'https://fcm.googleapis.com/fcm/send/example',
  ])
    assert.ok(validEndpoint(url))
  for (const url of [
    'http://web.push.apple.com/test',
    'https://web.push.apple.com.evil.test/test',
    'https://fcm.googleapis.com:9999/wp/test',
    'https://127.0.0.1/',
    'https://evil@test.com/',
    'https://fcm.googleapis.com/v1/projects/',
  ])
    assert.equal(validEndpoint(url), false)
})

test('encrypted Web Push is signed, separated by recipient, revocable and prunes expired devices', async (t) => {
  const server = createECDH('prime256v1'),
    client = createECDH('prime256v1')
  server.generateKeys()
  client.generateKeys()
  const pub = server.getPublicKey(),
    auth = randomBytes(16)
  const vapid = {
    privateKey: server.getPrivateKey().toString('base64url'),
    publicKey: pub.toString('base64url'),
  }
  const data = new Map(),
    deliveries = []
  const store = {
    rate: async () => {},
    snapshot: async (key) => (data.has(key) ? { data: data.get(key), time: 'test' } : null),
    commit: async (writes) => writes.forEach(([key, value]) => data.set(key, value)),
  }
  const env = { PUSH_VAPID: JSON.stringify(vapid), AUTH_KEY: 'a'.repeat(64), store }
  const device = (id) => ({
    endpoint: 'https://web.push.apple.com/' + id,
    keys: { p256dh: client.getPublicKey().toString('base64url'), auth: auth.toString('base64url') },
  })
  const act = (id, action) =>
    pushSettings(env, { id }, id === 'operator', { action, subscription: device(id) }, Date.now())
  let expired = false
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    deliveries.push({ url, init })
    return new Response(null, { status: expired ? 410 : 201 })
  })
  await act('operator', 'enable')
  await act('person', 'enable')
  await act('other', 'enable')
  await act('person', 'enable')
  const row = { customer: 'person', status: 'pending', address: 'SECRET', phone: 'SECRET' }
  await broadcast(env, row, 'Đã nhận yêu cầu', null)
  assert.equal(deliveries.length, 2)
  assert.deepEqual(deliveries.map((d) => d.url).sort(), [
    device('operator').endpoint,
    device('person').endpoint,
  ])
  const { init } = deliveries.find((d) => d.url.endsWith('/person'))
  assert.equal(init.redirect, 'manual')
  const key = await importJWK(
    {
      kty: 'EC',
      crv: 'P-256',
      x: pub.subarray(1, 33).toString('base64url'),
      y: pub.subarray(33).toString('base64url'),
    },
    'ES256',
  )
  await jwtVerify(init.headers.authorization.match(/t=([^,]+)/)[1], key, {
    audience: 'https://web.push.apple.com',
  })
  const body = Buffer.from(init.body),
    ephemeral = body.subarray(21, 86)
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), client.getPublicKey(), ephemeral])
  const ikm = hkdfSync('sha256', client.computeSecret(ephemeral), auth, info, 32)
  const derive = (label, n) =>
    hkdfSync(
      'sha256',
      ikm,
      body.subarray(0, 16),
      Buffer.from('Content-Encoding: ' + label + '\0'),
      n,
    )
  const cipher = createDecipheriv('aes-128-gcm', derive('aes128gcm', 16), derive('nonce', 12))
  cipher.setAuthTag(body.subarray(-16))
  const clear = Buffer.concat([cipher.update(body.subarray(86, -16)), cipher.final()])
  const message = JSON.parse(clear.subarray(0, clear.lastIndexOf(2)).toString())
  assert.match(message.body, /Đã nhận yêu cầu/)
  assert.ok(!message.body.includes('SECRET'))
  await act('person', 'disable')
  assert.equal((await act('person', 'status')).active, false)
  await assert.rejects(act('person', 'test'))
  expired = true
  await broadcast(env, row, 'Đã nhận yêu cầu', null)
  assert.equal((await act('operator', 'status')).active, false)
})
