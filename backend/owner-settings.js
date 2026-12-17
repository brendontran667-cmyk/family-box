import { check } from './auth.js'

const sizes = [180, 192, 512]
const apps = {
  guest: ['TN Spa & Beauty', 'TN Spa', '/', '/', '/'],
  admin: ['TN Spa · Quản trị', 'TN Quản trị', '/admin', '/', '/admin-'],
  team: ['TN Spa · Kỹ thuật viên', 'TN KTV', '/ktv/', '/ktv/', '/ktv/'],
  partner: ['TN Spa · Cổng đối tác', 'Đối tác', '/partner', '/partner', '/admin-'],
}
export async function appAsset(store, path) {
  const match =
    /^\/install\/(guest|admin|team|partner)\/(app.webmanifest|180.png|192.png|512.png)$/.exec(path)
  check(match, 404, 'Không có tài nguyên.')
  const [, app, file] = match
  const [name, short_name, start_url, scope, prefix] = apps[app]
  const headers = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }
  if (file === 'app.webmanifest') {
    const version = (await store.get('system/appIcon'))?.version || 0
    const icons = sizes.map((n) => ({
      src: '/install/' + app + '/' + n + '.png?v=' + version,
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
        theme_color: app === 'team' ? '#2c405d' : '#144b40',
        background_color: '#fff4e9',
      },
      { headers: { ...headers, 'Content-Type': 'application/manifest+json' } },
    )
  }
  const data = await store.get('appIcons/' + file)
  if (!data)
    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: prefix + 'lotus-' + file },
    })
  return new Response(
    Uint8Array.from(atob(data.png), (c) => c.charCodeAt(0)),
    { headers: { ...headers, 'Content-Type': 'image/png' } },
  )
}

export async function ownerSettings(store, user, kind, body, now) {
  const key = 'system/' + kind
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
      const dest = 'appIcons/' + n + '.png'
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
      ref: kind + '-' + next.version,
      at: now,
    },
    false,
  ])
  return next
}
