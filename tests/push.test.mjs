import test from 'node:test'
import assert from 'node:assert/strict'
import { broadcast, pushSettings, deliver } from '../backend/push.js'
import { assets } from '../pwa/assets.mjs'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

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

test('FCM validates tokens, isolates recipients and revokes disabled or expired devices', async () => {
  const docs = new Map(),
    sent = []
  const env = {
    AUTH_KEY: 'x'.repeat(64),
    FIREBASE_WEB: '{}',
    store: {
      rate: async () => {},
      snapshot: async (key) => (docs.has(key) ? { data: docs.get(key), time: 't' } : null),
      commit: async (writes) => writes.forEach(([key, data]) => docs.set(key, data)),
    },
    messaging: {
      send: async (payload) => {
        sent.push(payload)
        if (payload.token.startsWith('old'))
          throw Object.assign(new Error(), { code: 'messaging/registration-token-not-registered' })
      },
    },
  }
  const act = (id, admin, action, token) =>
    pushSettings(env, { id }, admin, { action, token }, Date.now())
  for (const token of ['short', 'a'.repeat(4097), null, { endpoint: 'https://example.org' }])
    await assert.rejects(act('guest', false, 'enable', token), { status: 400 })
  const guest = 'g'.repeat(120),
    owner = 'o'.repeat(120),
    expired = 'old'.repeat(50)
  await act('guest', false, 'enable', guest)
  await act('guest', false, 'enable', guest)
  await act('owner', true, 'enable', owner)
  await act('owner', true, 'enable', expired)
  assert.equal((await act('other', false, 'status', guest)).active, false)
  await broadcast(
    env,
    { customer: 'guest', status: 'pending', address: 'SECRET' },
    'Đã nhận yêu cầu',
    null,
  )
  assert.equal(sent.length, 3)
  assert.ok(!JSON.stringify(sent).includes('SECRET'))
  assert.equal(
    sent.find((x) => x.token === guest).data.link,
    'https://tn-spa-bmt-667.web.app/?history=1',
  )
  assert.equal(
    sent.find((x) => x.token === owner).data.link,
    'https://tn-spa-bmt-667.web.app/admin?view=orders',
  )
  assert.equal((await act('owner', true, 'status', expired)).active, false)
  await act('guest', false, 'disable', guest)
  await assert.rejects(act('guest', false, 'test', guest), { status: 409 })
  await deliver(env, 'owner', 'Đánh giá thử', 'reviews')
  assert.equal(
    sent.at(-1).webpush.fcmOptions.link,
    'https://tn-spa-bmt-667.web.app/admin?view=reviews',
  )
})

test('review alerts route to the review panel and reject external notification targets', async () => {
  const origin = 'https://tn-spa-bmt-667.web.app'
  const handlers = {},
    shown = [],
    opened = [],
    messages = []
  const self = {
    location: { origin },
    navigator: {},
    addEventListener: (event, fn) => (handlers[event] = fn),
    registration: { showNotification: async (title, options) => shown.push(options) },
    clients: {
      matchAll: async () => [
        { url: origin + '/admin', focus: async () => {}, postMessage: (m) => messages.push(m) },
      ],
      openWindow: (url) => opened.push(url),
    },
  }
  runInNewContext(
    readFileSync(new URL('../public/firebase-messaging-sw.js', import.meta.url), 'utf8'),
    { self, URL },
  )
  const booking=crypto.randomUUID()
  for (const link of [origin + '/admin?view=reviews', 'https://example.org/admin',origin+'/admin?view=orders&booking='+booking,origin+'/ktv/?booking='+booking]) {
    let task
    const waitUntil = (p) => {
      task = p
    }
    handlers.push({ data: { json: () => ({ data: { link } }) }, waitUntil })
    await task
    handlers.notificationclick({
      notification: { ...shown.at(-1), close() {} },
      waitUntil,
    })
    await task
  }
  assert.deepEqual(JSON.parse(JSON.stringify(messages)), ['open-reviews',{booking}])
  assert.deepEqual(shown.map(x=>x.icon), ['admin','guest','admin','team'].map(app=>'/install/'+app+'/192.png?role=1'))
  assert.deepEqual(opened, [origin + '/',origin+'/ktv/?booking='+booking])
})

test('each portal ships distinct PNGs for browser and phone installation', () => {
  for (const size of [180, 192, 512]) {
    const files = [assets()['lotus-' + size + '.png'], ...['admin', 'partner', 'team'].map(role =>
      readFileSync(new URL('../public/portal-icons/' + role + '-' + size + '.png', import.meta.url)))]
    assert.equal(new Set(files.map(file => file.toString('base64'))).size, 4)
    for (const file of files) {
      assert.equal(file.readUInt32BE(16), size)
      assert.equal(file.readUInt32BE(20), size)
    }
  }
})
