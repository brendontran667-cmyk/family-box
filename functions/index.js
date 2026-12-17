import { onRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { defineSecret } from 'firebase-functions/params'
import { initializeApp, getApps } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { FIREBASE_WEB } from './firebase-config.js'
import { adminFirestore } from './firestore-admin.js'
import worker, { runScheduledReminders } from './worker.bundle.js'

const adminApp = getApps()[0] || initializeApp()
const messaging = getMessaging(adminApp)
const database = getFirestore(adminApp)
database.settings({ ignoreUndefinedProperties: true })

const AUTH_KEY = defineSecret('AUTH_KEY')
const secrets = [AUTH_KEY]
const runtimeEnv = () => ({
  FIREBASE_WEB,
  AUTH_KEY: AUTH_KEY.value(),
  // Each request owns its write guard and post-commit notification hooks.
  store: adminFirestore(database),
  OWNER_EMAIL: 'brendontran667@gmail.com',
  messaging,
  authAdmin: getAuth(adminApp),
})

export const api = onRequest(
  { region: 'asia-southeast1', timeoutSeconds: 120, memory: '512MiB', secrets },
  async (req, res) => {
    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) value.forEach((item) => headers.append(key, item))
      else if (value != null) headers.set(key, value)
    }
    const host = req.get('x-forwarded-host') || req.get('host')
    const protocol = req.get('x-forwarded-proto')?.split(',')[0] || 'https'
    const url = `${protocol}://${host}${req.originalUrl || req.url}`
    if (req.ip && !headers.has('CF-Connecting-IP')) headers.set('CF-Connecting-IP', req.ip)
    const method = req.method.toUpperCase()
    const init = { method, headers }
    if (method !== 'GET' && method !== 'HEAD') init.body = req.rawBody
    try {
      const response = await worker.fetch(new Request(url, init), runtimeEnv())
      res.status(response.status)
      response.headers.forEach((value, key) => res.setHeader(key, value))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      console.error('TN SPA API adapter', error?.name || 'Error')
      res.status(500).json({ error: 'Máy chủ tạm thời không phản hồi. Vui lòng thử lại.' })
    }
  },
)

export const technicianReminders = onSchedule(
  {
    schedule: '3,13,23,33,43,53 0-14 * * *',
    timeZone: 'Etc/UTC',
    region: 'asia-southeast1',
    timeoutSeconds: 120,
    memory: '256MiB',
    secrets,
  },
  async () => runScheduledReminders(runtimeEnv()),
)
