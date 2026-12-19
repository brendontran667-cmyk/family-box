import { spaFlowRouting } from './spaflow-route.js'
import { profitWorkspace } from './profit.js'
import {closing} from './closing.js'
import {manageClub,club} from './club.js'
import {weekly,extendVisit} from './visits.js'
import { appAsset,ownerSettings } from './owner-settings.js'
import { ownerStart } from './start.js'
import { partner, proposals } from './partner.js'
import { favoriteTechs } from './quality.js'
import { authenticated, webConfig, saveCustomer } from './firebase.js'
import { firestore, photos } from './firestore.js'
import { linkLegacy } from './auth.js'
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
import { showcase } from './showcase.js'
import { availability } from './matching.js'
import { adminPage } from './admin.js'
import { readImage } from './media.js'

const publicPage = 'https://tn-spa-bmt-667.web.app'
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
import { pushSettings } from './push.js'
import { authorizeClock, reminders, setReturnReminder } from './reminders.js'
import { technician } from './technician.js'
import { move, observe, mailReady } from './phase4.js'
import { trip } from './trip.js'
import { chat } from './chat.js'
import { costs, directory } from './operations.js'
import { addWaitlist, listWaitlist, removeWaitlist } from './waitlist.js'
import { managePromotions, quoteBooking } from './promotions.js'
import { manageAccess, roleAllows, roleFor, scopedBusiness, scopedOrders } from './access.js'
import { manageAccounts } from './accounts.js'
export default {
  async fetch(request, env) {
    const { pathname: path, origin: host } = new URL(request.url)
    const method = request.method
    const origin = request.headers.get('Origin')
    if (method === 'GET' && typeof __PWA__ !== 'undefined' && Object.hasOwn(__PWA__, path)) {
      const mime = path.endsWith('.js')
        ? 'application/javascript'
        : path.endsWith('.png')
          ? 'image/png'
          : 'application/manifest+json'
      return new Response(
        Uint8Array.from(atob(__PWA__[path]), (ch) => ch.charCodeAt(0)),
        {
          headers: {
            'Content-Type': mime,
            'Cache-Control': 'no-cache',
            'X-Content-Type-Options': 'nosniff',
          },
        },
      )
    }
    const admin = path === '/admin' || path.startsWith('/ops')
    const header = {
      'Cache-Control': 'private, no-store',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
    }
    const reply = (data, status = 200) => Response.json(data, { status, headers: header })
    try {
      const now = Date.now()
      const firebase = !!env.FIREBASE_WEB
      check(firebase || env.LOCAL_ORIGIN, 503, 'Chưa cấu hình Firebase.')
      if (firebase && method !== 'OPTIONS' && path !== '/') {
        check(env.AUTH_KEY?.length >= 64, 503, 'Máy chủ chưa sẵn sàng.')
        const store = env.store || firestore(env)
        env = { ...env, DB: undefined, BUCKET: photos(store), store }
      }
      if(firebase && method==='GET' && path.startsWith('/install/'))return await appAsset(env.store,path)
      if (firebase && method === 'POST' && path === '/internal/ktv-reminders') {
        await authorizeClock(request)
        return reply(await reminders(env, now))
      }
      if (firebase && method === 'GET' && path === '/ktv')
        return Response.redirect(host + '/ktv/', 302)
      if (firebase && method === 'GET' && path === '/ktv/')
        return adminPage(
          true,
          typeof __TEAM__ !== 'undefined' ? __TEAM__ : '',
          (await settings(env)).brand,
          null,
          webConfig(env),
          true,
        )
      if (firebase && ['/partner','/partner/'].includes(path) && method==='GET')
        return adminPage(true,typeof __PARTNER__ === 'undefined'?'':__PARTNER__,(await settings(env)).brand,null,webConfig(env),'partner')
      if (firebase && ['/partner/api','/partner/push'].includes(path)) {
        check(method==='GET' ? !origin || origin===host : method==='POST' && origin===host,403,'Nguồn không hợp lệ.')
        const user=await authenticated(env,request,now)
        return reply(await partner(env,user,method==='POST'?await input(request,4500000):null,now,path.endsWith('/push')))
      }
      if (admin) {
        if (firebase && path === '/admin' && method === 'GET')
          return adminPage(true, env.ADMIN_JS, (await settings(env)).brand, null, webConfig(env))
        const emailUser = firebase ? await authenticated(env, request, now) : null
        const owner = !!(
          env.OWNER_EMAIL &&
          (firebase
            ? emailUser.email === env.OWNER_EMAIL.trim().toLowerCase()
            : request.headers.get('oai-authenticated-user-id') &&
              request.headers.get('oai-authenticated-user-email')?.toLowerCase() ===
                env.OWNER_EMAIL)
        )
        const role = owner ? { role: 'owner' } : firebase ? await roleFor(env.store, emailUser.email) : null
        if (path === '/admin' && method === 'GET')
          return adminPage(
          owner || !!role,
            env.ADMIN_JS,
            (await settings(env)).brand,
            new URL(request.url).searchParams.get('view'),
          )
        check(
          (owner || roleAllows(role, path, method)) &&
            (method === 'GET' ? !origin || origin === host : origin === host),
          403,
          'Tài khoản không có quyền thực hiện thao tác này.',
        )
        if (firebase && path === '/ops/profit' && ['GET', 'POST'].includes(method)) {
          check(owner, 403, 'Chỉ chủ sở hữu được xem và sửa kịch bản lợi nhuận.')
          const data = method === 'POST' ? await input(request, 950000) : null
          if (method === 'POST') check(data.workspace, 400, 'Thiếu dữ liệu kịch bản.')
          return reply(await profitWorkspace(env.store, emailUser.id, data, now))
        }
        if(firebase&&path==='/ops/club'&&['GET','POST'].includes(method)){
          check(owner,403,'Chỉ chủ nền tảng.')
          return reply(await manageClub(env,emailUser,method==='POST'?await input(request):null,now))
        }
        if(firebase && ['/ops/payout','/ops/appIcon'].includes(path) && ['GET','POST'].includes(method)){
          check(owner,403,'Chỉ dành cho chủ nền tảng.')
          return reply(await ownerSettings(env.store,emailUser,path.slice(5),method==='POST'?await input(request,1800000):null,now,new URL(request.url).searchParams.get('app') || 'guest'))
        }
        if(firebase && path==='/ops/start-exception' && method==='POST'){
          check(owner,403,'Chỉ chủ nền tảng được xác nhận ngoại lệ.')
          return reply(await ownerStart(env.store,emailUser,await input(request),now))
        }
        if(role?.role==='partner'){
          if(method==='POST') await env.store.begin()
          check((await settings(env)).spas.some(s=>s.active&&s.id===role.spaId),403,'Tiệm đã ngừng hoạt động.')
          const current=await roleFor(env.store,emailUser.email)
          check(current?.role==='partner'&&current.spaId===role.spaId,403,'Quyền đã thay đổi.')
        }
        if(firebase && path==='/ops/proposals' && ['GET','POST'].includes(method)){
          check(owner,403,'Chỉ dành cho quản trị tổng.')
          if(method==='POST')await env.store.begin()
          return reply(await proposals(env.store,method==='POST'?await input(request):null,emailUser,now))
        }
        const assertOrderScope = async (id) => {
          if (role?.role !== 'partner') return
          const row = await env.store.get('bookings/' + id)
          check(
            row?.mode === 'spa' && row.detail?.spaId === role.spaId,
            403,
            'Đơn không thuộc spa được giao cho tài khoản này.',
          )
        }
        if (
          firebase &&
          path.startsWith('/ops/trip/') &&
          /^[a-f0-9-]{36}$/.test(path.slice(10)) &&
          method === 'GET'
        )
          return reply(
            await trip(
              env,
              emailUser,
              path.slice(10),
              'owner',
              method === 'POST' ? await input(request) : null,
              now,
            ),
          )
        if (firebase && path === '/ops/directory' && method === 'GET')
          return reply(await directory(env))
        if (firebase && path === '/ops/costs' && ['GET', 'POST'].includes(method))
          return reply(
            await costs(
              env,
              new URL(request.url).searchParams.get('month'),
              method === 'POST' ? await input(request) : null,
            ),
          )
        if (firebase && path === '/ops/locate' && method === 'POST') {
          const { address } = await input(request)
          check(
            typeof address === 'string' && address.trim().length >= 5 && address.length <= 160,
            400,
            'Nhập địa chỉ đầy đủ.',
          )
          const url = new URL('https://photon.komoot.io/api/')
          url.search = new URLSearchParams({
            q: address + ', Buôn Ma Thuột, Đắk Lắk, Việt Nam',
            lat: '12.6667',
            lon: '108.0500',
            limit: '1',
            lang: 'en',
          })
          const result = await fetch(url, { headers: { 'User-Agent': 'TNSpaBooking/1.0 (Buon Ma Thuot)' }, signal: AbortSignal.timeout(9000) })
          check(result.ok, 503, 'Tạm thời chưa tra được địa chỉ.')
          const match = (await result.json()).features?.[0]
          const [lng, lat] = match?.geometry?.coordinates ?? []
          check(
            match && Number.isFinite(lat) && Number.isFinite(lng) && lat >= 12.2 && lat <= 13.1 && lng >= 107.6 && lng <= 108.6,
            404,
            'Không tìm thấy địa chỉ.',
          )
          const p = match.properties ?? {}
          return reply({ lat, lng, label: [p.name, p.street, p.city, p.state, p.country].filter(Boolean).join(', ') })
        }
        if (firebase && /^\/ops\/chat(?:\/[\w-]+)?$/.test(path) && ['GET', 'POST'].includes(method))
          return reply(
            await chat(
              env,
              emailUser,
              true,
              path,
              method === 'POST' ? await input(request) : null,
              now,
            ),
          )
        if (firebase && path === '/ops/push' && ['GET', 'POST'].includes(method))
          return reply(
            await pushSettings(
              env,
              emailUser,
              true,
              method === 'GET' ? null : await input(request),
              now,
            ),
          )
        if (firebase && path === '/ops/audit' && method === 'GET')
          return reply({
            ready: mailReady(env),
            logs: (await env.store.query('audit', 'at', 'GREATER_THAN', now - 30 * 86400000))
              .sort((a, b) => b.at - a.at)
              .slice(0, 200),
          })
        if (firebase && path === '/ops/promotions' && ['GET', 'POST'].includes(method)) {
          if (method === 'POST') await env.store.begin()
          return reply(await managePromotions(env.store, method === 'POST' ? await input(request) : null, now))
        }
        if (firebase && path === '/ops/access' && ['GET', 'POST'].includes(method)) {
          check(owner, 403, 'Chỉ chủ sở hữu được quản lý tài khoản phụ.')
          if (method === 'POST') await env.store.begin()
          return reply(await manageAccess(env.store, method === 'POST' ? await input(request) : null, await settings(env), now))
        }
        if (firebase && path === '/ops/accounts' && ['GET', 'POST'].includes(method)) {
          check(owner, 403, 'Chỉ chủ nền tảng được quản lý tài khoản.')
          if (method === 'POST') await env.store.begin()
          return reply(await manageAccounts(env, emailUser, method === 'POST' ? await input(request) : null,
            new URL(request.url).searchParams.get('page'), now))
        }
        if (firebase && method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/move$/.test(path)) {
          const id = path.split('/')[2]
          await env.store.begin()
          await assertOrderScope(id)
          if(!owner){
            const active=await roleFor(env.store,emailUser.email)
            check(active?.role===role.role && active.spaId===role.spaId,403,'Quyền đã thay đổi.')
          }
          observe(env, path, emailUser.email, now)
          return reply(await move(env, id, null, await input(request), now))
        }
        if (firebase && method === 'POST') {
          await env.store.begin()
          if(!owner){
            const active=await roleFor(env.store,emailUser.email)
            check(active?.role===role.role && active.spaId===role.spaId,403,'Quyền đã thay đổi.')
          }
          observe(env, path, emailUser.email, now)
        }
        if(firebase && path==='/ops/spaflow-routing' && ['GET','POST'].includes(method)){
          check(owner,403,'Chỉ chủ nền tảng được phân bổ đơn tại nhà.')
          return reply(await spaFlowRouting(env.store,method==='POST'?await input(request):null,now,emailUser.email))
        }
        if(firebase&&path==='/ops/daily'&&['GET','POST'].includes(method)){
          check(owner,403,'Chỉ chủ nền tảng.')
          return reply(await closing(env.store,new URL(request.url).searchParams.get('day'),method==='POST'?await input(request):null,now,emailUser.email))
        }
        if (firebase && path === '/ops/identity' && method === 'GET')
          return reply({ email: emailUser.email, role: role?.role ?? 'owner', spaId: role?.spaId ?? null })
        if (path === '/ops/config' && method === 'GET') {
          const c = await settings(env)
          return reply(owner ? c : scopedBusiness(c, role))
        }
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
          return reply(scopedOrders(await list(env, null, now, true), role))
        if (method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/cancel$/.test(path))
          return reply(await cancelByOwner(env, path.split('/')[2], now))
        if (method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/collect$/.test(path))
          return reply(await collect(env, path.split('/')[2], await input(request), now))
        if (method === 'POST' && /^\/ops\/[0-9a-f-]{36}\/settle$/.test(path))
          return reply(await settle(env, path.split('/')[2], now, await input(request)))
        if (path === '/ops' && method === 'GET')
          return reply(scopedOrders(await list(env, null, now), role))
        if (/^\/ops\/[0-9a-f-]{36}$/.test(path) && method === 'POST') {
          await assertOrderScope(path.slice(5))
          const choice=await input(request)
          if(role?.role==='partner')check(choice.status==='declined'||choice.spaId===role.spaId,403,'Sai tiệm.')
          return reply(await decide(env,path.slice(5),choice,now))
        }
        return reply({ error: 'Không tìm thấy.' }, 404)
      }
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
      check(
        (firebase || env.DB) && env.AUTH_KEY?.length >= 64,
        503,
        'Dịch vụ chưa sẵn sàng.',
      )
      if (path === '/health' && method === 'GET') {
        if (firebase) {
          await settings(env)
          const lock = await env.store.get('system/guard')
          check(lock, 503, 'Chưa hoàn tất chuyển dữ liệu.')
          return reply({ ok: true, images: true, storage: 'firestore', auth: 'firebase' })
        }
        await env.DB.prepare('SELECT 1 FROM bookings LIMIT 1').first()
        return reply({ ok: true, images: Boolean(env.BUCKET) })
      }
      if (path === '/catalog' && method === 'GET') {
        if (firebase && new URL(request.url).searchParams.get('showcase') === '1') return reply(await showcase(env.store,now))
        const data = publicConfig(await settings(env))
        if (firebase) data.firebase = webConfig(env)
        data.bookingExtras = firebase
        return reply(data)
      }
      if (path.startsWith('/media/') && method === 'GET')
        return await readImage(env, await settings(env), path.slice('/media/'.length), header)
      if (path === '/availability' && method === 'POST')
        return reply(await availability(env, await settings(env), await input(request), now))
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
      if (!firebase && method === 'POST' && path === '/register') {
        await input(request)
        return reply(await register(env, ip, now), 201)
      }
      if (!firebase && method === 'POST' && path === '/verify')
        return reply(await verify(env, ip, await input(request), now))
      const user = firebase
        ? await authenticated(env, request, now)
        : await identify(env, request, now)
      if (
        firebase &&
        path.startsWith('/team/trip/') &&
        /^[a-f0-9-]{36}$/.test(path.slice(11)) &&
        ['GET', 'POST'].includes(method)
      )
        return reply(
          await trip(
            env,
            user,
            path.slice(11),
            'team',
            method === 'POST' ? await input(request) : null,
            now,
          ),
        )
      if (
        firebase &&
        path.startsWith('/trip/') &&
        /^[a-f0-9-]{36}$/.test(path.slice(6)) &&
        method === 'GET'
      )
        return reply(
          await trip(
            env,
            user,
            path.slice(6),
            'guest',
            method === 'POST' ? await input(request) : null,
            now,
          ),
        )
      if(firebase&&path==='/membership'&&['GET','POST'].includes(method))
        return reply(await club(env,user,method==='POST'?await input(request):null,now))
      if (firebase && path === '/chat' && ['GET', 'POST'].includes(method))
        return reply(
          await chat(env, user, false, path, method === 'POST' ? await input(request) : null, now),
        )
      if (firebase && ['/team', '/team/push'].includes(path) && ['GET', 'POST'].includes(method)) {
        check(
          !origin || origin === host || origin === env.LOCAL_ORIGIN,
          403,
          'Hãy mở ứng dụng kỹ thuật viên.',
        )
        return reply(
          await technician(env, user, path, method === 'POST' ? await input(request) : null, now),
        )
      }
      if (firebase && path === '/push' && ['GET', 'POST'].includes(method))
        return reply(
          await pushSettings(env, user, false, method === 'GET' ? null : await input(request), now),
        )
      if (
        firebase &&
        method === 'POST' &&
        (path === '/link-legacy' || path.startsWith('/bookings'))
      )
        await env.store.begin()
      if (firebase && method === 'POST' && path.startsWith('/bookings')) {
        if (/^\/bookings\/[0-9a-f-]{36}\/reminder$/.test(path))
          return reply(await setReturnReminder(env.store, user.id, path.split('/')[2], (await input(request)).day, now))
        observe(env, path, null, now)
        if(/^\/bookings\/[0-9a-f-]{36}\/extra$/.test(path))return reply(await extendVisit(env,user,path.split('/')[2],await input(request),now))
        if (/^\/bookings\/[0-9a-f-]{36}\/move$/.test(path))
          return reply(await move(env, path.split('/')[2], user.id, await input(request), now))
      }
      if (firebase && path === '/favorite-techs' && ['GET','POST'].includes(method))
        return reply(await favoriteTechs(env.store,user.id,method === 'GET' ? null : await input(request)))
      if (firebase && path === '/favorites' && (method === 'GET' || method === 'POST')) {
        const key = 'favorites/' + user.id
        const old = await env.store.snapshot(key)
        const ids = new Set(old?.data.services ?? [])
        if (method === 'POST') {
          const { service, enabled } = await input(request)
          check(
            Number.isSafeInteger(service) && service >= 0 && typeof enabled === 'boolean',
            400,
            'Dịch vụ không hợp lệ.',
          )
          if (enabled) {
            const c = await settings(env)
            check(
              c.services.some((s) => s.id === service && s.active),
              409,
              'Dịch vụ không còn hoạt động.',
            )
            const active = new Set(c.services.map((s) => s.id))
            for (const id of ids) if (!active.has(id)) ids.delete(id)
            ids.add(service)
          } else ids.delete(service)
          await env.store.commit([[key, { id: user.id, services: [...ids] }, old?.time ?? false]])
        }
        return reply([...ids])
      }
      if (firebase && path === '/waitlist' && method === 'GET')
        return reply(await listWaitlist(env.store, user.id, now))
      if (firebase && path === '/waitlist' && method === 'POST') {
        await env.store.begin()
        return reply(await addWaitlist(env, user.id, await input(request), now), 201)
      }
      if (firebase && method === 'POST' && /^\/waitlist\/[0-9a-f-]{36}\/cancel$/.test(path)) {
        await env.store.begin()
        return reply(await removeWaitlist(env.store, user.id, path.split('/')[2]))
      }
      if (firebase && method === 'POST' && path === '/identity')
        return reply(await saveCustomer(env.store, user, now))
      if (firebase && method === 'POST' && path === '/quote')
        return reply(await quoteBooking(env, user.id, await input(request), now))
      if(firebase && method==='GET' && path==='/link-legacy'){
        const pending=await env.store.query('legacy','last_step','GREATER_THAN',-1,30)
        return reply({available:pending.some(x=>!x.linked)})
      }
      if (firebase && method === 'POST' && path === '/link-legacy')
        return reply(await linkLegacy(env, ip, await input(request), now, user.id))
      if (firebase && method === 'POST' && path === '/bookings')
        await saveCustomer(env.store, user, now)
      if (method === 'POST' && /^\/bookings\/[0-9a-f-]{36}\/review$/.test(path))
        return reply(await review(env, path.split('/')[2], user.id, await input(request), now))
      if (path === '/logout' && method === 'POST') {
        if (firebase) return reply({ ok: true })
        await env.DB.prepare(
          'UPDATE customers SET session_hash=NULL,expires_at=NULL WHERE session_hash=?',
        )
          .bind(user.hash)
          .run()
        return reply({ ok: true })
      }
      if (path === '/bookings' && method === 'GET') return reply(await list(env, user.id, now))
      if(path==='/bookings'&&method==='POST'){
        const b=await input(request)
        if(firebase&&b.weeks>1)return reply(await weekly(env,user.id,b,now,create),201)
        return reply(await create(env,user.id,b,now),201)
      }
      if (method === 'POST' && /^\/bookings\/[0-9a-f-]{36}\/cancel$/.test(path))
        return reply(await cancel(env, user.id, path.split('/')[2], now))
      return reply({ error: 'Không tìm thấy.' }, 404)
    } catch (e) {
      if (Number.isInteger(e.status) && ((e.status >= 400 && e.status < 500) || e.status === 503))
        return reply({ error: e.message }, e.status)
      console.error('TN SPA API', e.name, e.code ?? e.http ?? 'unknown')
      return reply({ error: 'Chưa thể xử lý yêu cầu. Hãy kiểm tra lịch và thử lại.' }, 500)
    }
  },
}

export async function runScheduledReminders(env, now = Date.now()) {
  const store = env.store || firestore(env)
  return reminders({ ...env, DB: undefined, BUCKET: photos(store), store }, now)
}

