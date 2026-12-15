import { check, identify, register, verify } from './auth.js'
import {
  cancel,
  create,
  list,
  decide,
  cancelByOwner,
  collect,
  settle,
  review,
  report,
} from './orders.js'
import { settings, saveSettings, publicConfig, deleteRecord } from './business.js'
import { availability } from './matching.js'
import { adminPage } from './admin.js'
import { readImage } from './media.js'

const publicPage = 'https://brendontran667-cmyk.github.io'
async function input(request, max = 8192) {
  check(
    request.headers.get('Content-Type')?.split(';')[0] === 'application/json',
    415,
    'Cần dữ liệu JSON.',
  )
  check(Number(request.headers.get('Content-Length')) <= max, 413, 'Yêu cầu quá dài.')
  const text = await request.text()
  check(text.length <= max, 413, 'Yêu cầu quá dài.')
  let body
  try {
    body = JSON.parse(text)
  } catch {}
  check(body && typeof body === 'object' && !Array.isArray(body), 400, 'Dữ liệu không hợp lệ.')
  return body
}
export default {
  async fetch(request, env) {
    const { pathname: path, origin: host } = new URL(request.url)
    const method = request.method
    const origin = request.headers.get('Origin')
    const admin = path === '/admin' || path.startsWith('/ops')
    const header = {
      'Cache-Control': 'private, no-store',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
    }
    const reply = (data, status = 200) => Response.json(data, { status, headers: header })
    try {
      const now = Date.now()
      if (admin) {
        const owner = !!(
          env.OWNER_EMAIL &&
          request.headers.get('oai-authenticated-user-id') &&
          request.headers.get('oai-authenticated-user-email')?.toLowerCase() === env.OWNER_EMAIL
        )
        if (path === '/admin' && method === 'GET')
          return adminPage(
            owner,
            env.ADMIN_JS,
            (await settings(env)).brand,
            new URL(request.url).searchParams.get('view'),
          )
        check(
          owner && (method === 'GET' ? !origin || origin === host : origin === host),
          403,
          'Chỉ chủ sở hữu được thực hiện thao tác này.',
        )
        if (path === '/ops/config' && method === 'GET') return reply(await settings(env))
        if (path.startsWith('/ops/media/') && method === 'GET')
          return await readImage(
            env,
            await settings(env),
            path.slice('/ops/media/'.length),
            header,
            true,
          )
        if (path === '/ops/config' && method === 'POST')
          return reply(await saveSettings(env, await input(request, 4500000)))
        if (path === '/ops/config/delete' && method === 'POST')
          return reply(await deleteRecord(env, await input(request), now))
        if (path === '/ops/report' && method === 'GET')
          return reply(await report(env, new URL(request.url).searchParams.get('month')))
        if (path === '/ops/orders' && method === 'GET')
          return reply(await list(env, null, now, true))
        if (method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/cancel$/.test(path))
          return reply(await cancelByOwner(env, path.split('/')[2], now))
        if (method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/collect$/.test(path))
          return reply(await collect(env, path.split('/')[2], await input(request), now))
        if (method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/settle$/.test(path))
          return reply(await settle(env, path.split('/')[2], now))
        if (path === '/ops' && method === 'GET') return reply(await list(env, null, now))
        if (/^\/ops\/[0-9a-f-]{36}$/.test(path) && method === 'POST')
          return reply(await decide(env, path.slice(5), await input(request), now))
        return reply({ error: 'Không tìm thấy.' }, 404)
      }
      if (path === '/' && method === 'GET')
        return Response.redirect(publicPage + '/family-box/', 302)
      check(
        !origin || origin === publicPage || origin === host || origin === env.LOCAL_ORIGIN,
        403,
        'Nguồn yêu cầu không hợp lệ.',
      )
      if (origin)
        Object.assign(header, {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-FamilyBox-Session',
          'Access-Control-Max-Age': '600',
        })
      if (method === 'OPTIONS') return new Response(null, { status: 204, headers: header })
      check(env.DB && env.AUTH_KEY?.length >= 64, 503, 'Dịch vụ chưa sẵn sàng.')
      if (path === '/health' && method === 'GET') {
        await env.DB.prepare('SELECT 1 FROM bookings LIMIT 1').first()
        return reply({ ok: true, images: Boolean(env.BUCKET) })
      }
      if (path === '/catalog' && method === 'GET') return reply(publicConfig(await settings(env)))
      if (path.startsWith('/media/') && method === 'GET')
        return await readImage(env, await settings(env), path.slice('/media/'.length), header)
      if (path === '/availability' && method === 'POST')
        return reply(await availability(env, await settings(env), await input(request), now))
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
      if (method === 'POST' && path === '/register') {
        await input(request)
        return reply(await register(env, ip, now), 201)
      }
      if (method === 'POST' && path === '/verify')
        return reply(await verify(env, ip, await input(request), now))
      const user = await identify(env, request, now)
      if (method === 'POST' && /^\/bookings\/[0-9a-f-]{36}\/review$/.test(path))
        return reply(await review(env, path.split('/')[2], user.id, await input(request), now))
      if (path === '/logout' && method === 'POST') {
        await env.DB.prepare(
          'UPDATE customers SET session_hash=NULL,expires_at=NULL WHERE session_hash=?',
        )
          .bind(user.hash)
          .run()
        return reply({ ok: true })
      }
      if (path === '/bookings' && method === 'GET') return reply(await list(env, user.id, now))
      if (path === '/bookings' && method === 'POST')
        return reply(await create(env, user.id, await input(request), now), 201)
      if (method === 'POST' && /^\/bookings\/[0-9a-f-]{36}\/cancel$/.test(path))
        return reply(await cancel(env, user.id, path.split('/')[2], now))
      return reply({ error: 'Không tìm thấy.' }, 404)
    } catch (e) {
      if (Number.isInteger(e.status) && e.status >= 400 && e.status < 500)
        return reply({ error: e.message }, e.status)
      return reply({ error: 'Chưa thể xử lý yêu cầu. Hãy kiểm tra lịch và thử lại.' }, 500)
    }
  },
}
