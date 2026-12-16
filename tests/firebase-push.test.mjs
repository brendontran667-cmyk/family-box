import test from 'node:test'
import assert from 'node:assert/strict'
import { adminPage } from '../backend/admin.js'
import { pushSettings, deliver } from '../backend/push.js'

test('admin and technician pages allow only the Firebase endpoints needed for messaging', () => {
  for (const team of [false, true]) {
    const response = adminPage(true, '', 'TN Spa', null, {}, team)
    const policy = response.headers.get('Content-Security-Policy')
    const connect = policy.match(/connect-src ([^;]+)/)?.[1].split(' ')
    assert.ok(connect.includes('https://firebaseinstallations.googleapis.com'))
    assert.ok(connect.includes('https://fcmregistrations.googleapis.com'))
    assert.ok(connect.includes("'self'"))
    assert.ok(!connect.includes('*'))
  }
})

test('FCM devices are isolated by recipient and invalid tokens are removed', async () => {
  const documents = new Map()
  const sent = []
  const env = {
    AUTH_KEY: 'a'.repeat(64),
    FIREBASE_WEB: JSON.stringify({ messagingSenderId: 'test' }),
    messaging: { send: async (message) => {
      sent.push(message)
      if (message.token.startsWith('expired'))
        throw Object.assign(Error('expired'), { code: 'messaging/registration-token-not-registered' })
    } },
    store: {
      rate: async () => {},
      snapshot: async (key) => documents.has(key) ? { data: documents.get(key), time: 'test' } : null,
      commit: async (writes) => writes.forEach(([key, value]) => documents.set(key, value)),
    },
  }
  const user = { id: 'test-user' }
  const token = 'valid'.repeat(30)
  const expired = 'expired'.repeat(20)
  const act = (recipient, action, device) => pushSettings(env, user, recipient, { action, token: device }, Date.now())
  await act('tech-5', 'enable', token)
  await act('tech-5', 'enable', expired)
  assert.equal((await act('owner', 'status', token)).active, false)
  assert.equal((await act('tech-5', 'status', token)).active, true)
  await deliver(env, 'tech-5', 'Ca mới')
  assert.equal(sent.length, 2)
  assert.equal(sent[0].data.link, 'https://tn-spa-bmt-667.web.app/ktv/')
  assert.equal(sent[0].webpush.fcmOptions.link, sent[0].data.link)
  assert.deepEqual(documents.get('pushDevices/tech-5').devices, [token])
  await act('tech-5', 'disable', token)
  await assert.rejects(act('tech-5', 'test', token))
})
