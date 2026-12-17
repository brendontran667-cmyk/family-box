import { check, derive } from './auth.js'

export function webConfig(env) {
  const { apiKey, authDomain, projectId, appId } = JSON.parse(env.FIREBASE_WEB)
  check(projectId === 'tn-spa-bmt-667' && apiKey, 503, 'Chưa cấu hình Firebase.')
  return { apiKey, authDomain, projectId, appId }
}

export async function identity(env, method, body) {
  const r = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:' +
      method +
      '?key=' +
      encodeURIComponent(webConfig(env).apiKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    },
  )
  const data = await r.json()
  if (!r.ok)
    throw Object.assign(new Error('Không thể xác minh tài khoản.'), {
      firebaseCode: data.error?.message?.split(' ')[0],
      http: r.status,
    })
  return data
}

// Only this server can derive the internal account credentials. The two
// purposes have separate HMAC domains and no relationship to a customer's ID.
let cached
export async function serverIdentity(env) {
  if (cached?.key === env.AUTH_KEY && cached.until > Date.now()) return cached
  const secret = async (purpose) =>
    Array.from(await derive(env, 'tn-spa-bmt-667:firestore:v1:' + purpose), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
  const email = 'worker-' + (await secret('identity')).slice(0, 32) + '@tn-spa.invalid'
  const payload = { email, password: await secret('password'), returnSecureToken: true }
  const user = await identity(env, 'signInWithPassword', payload)
  check(user.localId === 'o0Elew4L5xZAn9CPgwNx1P882eU2', 503, 'Không kết nối được kho dữ liệu.')
  cached = {
    key: env.AUTH_KEY,
    uid: user.localId,
    token: user.idToken,
    until: Date.now() + 3000000,
  }
  return cached
}

import { createRemoteJWKSet, jwtVerify } from 'jose'
const googleKeys = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  ),
)

export function verifiedUser(env, claims, account, now) {
  const project = webConfig(env).projectId
  check(
    account &&
      !account.disabled &&
      account.localId === claims.sub &&
      claims.aud === project &&
      claims.iss === 'https://securetoken.google.com/' + project &&
      /^[a-zA-Z0-9_-]{20,128}$/.test(claims.sub) &&
      claims.exp * 1000 > now &&
      claims.auth_time * 1000 <= now + 30000 &&
      claims.auth_time >= Number(account.validSince ?? 0) &&
      ['password','google.com'].includes(claims.firebase?.sign_in_provider) &&
      claims.email &&
      claims.email === account.email,
    401,
    'Phiên đã hết hạn. Vui lòng đăng nhập lại.',
  )
  check(
    account.emailVerified === true && claims.email_verified === true,
    403,
    'Hãy xác minh địa chỉ email trước khi tiếp tục.',
  )
  return { id: claims.sub, email: account.email.toLowerCase() }
}
export async function authenticated(env, request, now) {
  const token = request.headers.get('X-FamilyBox-Session')
  const invalid = 'Vui lòng đăng nhập lại bằng email đã xác minh.'
  check(token && token.length < 8192, 401, invalid)
  const project = webConfig(env).projectId
  let claims, account
  try {
    claims = (
      await jwtVerify(token, googleKeys, {
        issuer: 'https://securetoken.google.com/' + project,
        audience: project,
        algorithms: ['RS256'],
      })
    ).payload
    account = (await identity(env, 'lookup', { idToken: token })).users?.[0]
  } catch (e) {
    if (e.http >= 500 || e.code === 'ERR_JWKS_TIMEOUT' || e instanceof TypeError) throw e
    check(false, 401, invalid)
  }
  return verifiedUser(env, claims, account, now)
}
export async function saveCustomer(store, user, now) {
  const path = 'customers/' + user.id
  const old = await store.snapshot(path)
  if (old?.data.email !== user.email) {
    try {
      await store.commit([
        [path, { ...old?.data, ...user, created_at: old?.data.created_at ?? now }, old?.time ?? false],
      ])
    } catch (e) {
      if (e.status !== 409 || (await store.get(path))?.email !== user.email) throw e
    }
  }
  return user
}
