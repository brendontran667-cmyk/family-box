import { check } from './auth.js'

const sizes = [180, 192, 512]
const apps = {
  guest: ['TN Spa & Beauty', 'TN Spa', '/', '/', '/'],
  admin: ['TN Spa · Quản trị', 'TN Quản trị', '/admin', '/', '/admin-'],
  team: ['TN Spa · Kỹ thuật viên', 'TN KTV', '/ktv/', '/ktv/', '/ktv/'],
  partner: ['TN Spa · Cổng đối tác', 'Đối tác', '/partner', '/partner', '/admin-'],
}
const iconKey = app => app === 'guest' ? 'appIcon' : 'appIcon-' + app
const iconPath = (app, file) => 'appIcons/' + (app === 'guest' ? '' : app + '-') + file
export async function appAsset(store, path) {
  const match =
    /^\/install\/(guest|admin|team|partner)\/(app.webmanifest|180.png|192.png|512.png)$/.exec(path)
  check(match, 404, 'Không có tài nguyên.')
  const [, app, file] = match
  const [name, short_name, start_url, scope, prefix] = apps[app]
  const headers = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }
  if (file === 'app.webmanifest') {
    const version = (await store.get('system/' + iconKey(app)))?.version || 0
    const icons = sizes.map((n) => ({
      src: '/install/' + app + '/' + n + '.png?v=' + (app === 'guest' ? '' : 'role-') + version,
      sizes: n + 'x' + n,
      type: 'image/png',
      purpose: 'any',
    }))
    return Response.json(
      {
        id: start_url,
        name,
        short_name,
        start_url,
        scope,
        display: 'standalone',
        lang: 'vi',
        icons,
        theme_color: '#193c29',
        background_color: '#fffaf1',
      },
      { headers: { ...headers, 'Content-Type': 'application/manifest+json' } },
    )
  }
  const data = await store.get(iconPath(app, file))
  if (!data)
    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: app === 'guest' ? prefix + 'lotus-' + file : '/portal-icons/' + app + '-' + file },
    })
  return new Response(
    Uint8Array.from(atob(data.png), (c) => c.charCodeAt(0)),
    { headers: { ...headers, 'Content-Type': 'image/png' } },
  )
}

export async function ownerSettings(store, user, kind, body, now, app = 'guest') {
  check(Object.hasOwn(apps, app), 400, 'Ứng dụng không hợp lệ.')
  const key = 'system/' + (kind === 'appIcon' ? iconKey(app) : kind)
  if (body) await store.begin()
  const old = (await store.get(key)) || { version: 0 }
  if (!body) return old
  check(old.version === body.version, 409, 'Cấu hình đã đổi. Tải lại trước khi lưu.')
  const next = { version: old.version + 1 }
  const writes = []
  if (kind === 'payout') {
    next.enabled = body.enabled === true
    if (next.enabled) {
      for (const k of ['bank', 'account', 'recipient']) {
        const v = body[k]
        check(
          typeof v === 'string' &&
            (k === 'account' ? /^(?!0+$)[0-9]{5,30}$/ : /^[\p{L}\p{M}0-9 .&()-]{2,90}$/u).test(
              v.trim(),
            ) &&
            !/MẪU|FAKE|DEMO/i.test(v),
          400,
          'Nhập thông tin thật, không dùng tài khoản mẫu.',
        )
        next[k] = v.trim()
      }
    }
  } else {
    next.enabled = !body.reset
    for (const n of sizes) {
      const dest = iconPath(app, n + '.png')
      if (body.reset) {
        writes.push([dest, null])
        continue
      }
      const png = body.images?.[n]
      check(
        typeof png === 'string' && png.length < 900000 && /^iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(png),
        400,
        'Ảnh PNG quá lớn hoặc không hợp lệ.',
      )
      const data = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const view = new DataView(data.buffer)
      check(
        data.length > 32 && view.getUint32(16) === n && view.getUint32(20) === n,
        400,
        'Kích thước sai.',
      )
      writes.push([dest, { png }])
    }
  }
  await store.save([key, next], ...writes, [
    'audit/' + crypto.randomUUID(),
    {
      actor: user.email,
      event: kind === 'payout' ? 'Đổi tài khoản nhận tiền' : 'Đổi biểu tượng ứng dụng',
      ref: key.slice(7) + '-' + next.version,
      at: now,
    },
    false,
  ])
  return next
}
