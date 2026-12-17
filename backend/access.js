import { check } from './auth.js'

const validEmail = (email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)

export async function roleFor(store, email) {
  const access = await store.get('system/access')
  return access?.users?.find((user) => user.active && user.email === email) ?? null
}

export async function manageAccess(store, body, c, now) {
  const path = 'system/access'
  const snap = await store.snapshot(path)
  const users = snap?.data.users ?? []
  if (!body) return users
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  check(validEmail(email), 400, 'Nhập email hợp lệ đã xác minh trong Firebase.')
  const next = users.filter((user) => user.email !== email)
  if (!body.remove) {
    check(['dispatcher', 'partner'].includes(body.role), 400, 'Chọn điều phối viên hoặc đối tác spa.')
    const spaId = body.role === 'partner' ? body.spaId : null
    if (body.role === 'partner')
      check(Number.isInteger(spaId) && c.spas.some((spa) => spa.id === spaId && spa.active), 400, 'Chọn spa đang hoạt động.')
    next.push({ channel:crypto.randomUUID(), email, role: body.role, spaId, active: true, updated_at: now })
  }
  check(next.length <= 100, 400, 'Tối đa 100 tài khoản phụ.')
  await store.save([path, { users: next }, snap?.time ?? false])
  return next
}

export function roleAllows(role, path, method) {
  if (role?.role === 'dispatcher')
    return (
      (method === 'GET' && ['/ops', '/ops/orders', '/ops/config', '/ops/identity'].includes(path)) ||
      (method === 'POST' && /^\/ops\/[0-9a-f-]{36}(?:\/move)?$/.test(path))
    )
  if (role?.role === 'partner')
    return (
      (method === 'GET' && ['/ops', '/ops/orders', '/ops/config', '/ops/identity'].includes(path)) ||
      (method === 'POST' && /^\/ops\/[0-9a-f-]{36}(?:\/move)?$/.test(path))
    )
  return false
}

export function scopedBusiness({appearanceHistory,...c}, role) {
  if (!role || role.role === 'dispatcher')
    return {
      ...c,
      staff: c.staff.map(({ loginEmail, pushGeneration, pointAddress, share, lat, lng, ...staff }) => staff),
    }
  const spa = c.spas.find((item) => item.id === role.spaId)
  const staff = c.staff
    .filter((tech) => tech.active && tech.spas.includes(role.spaId))
    .map(({ loginEmail, pushGeneration, pointAddress, share, lat, lng, ...item }) => item)
  return {
    ...c,
    areas: c.areas.filter((area) => area.id === spa?.area),
    spas: spa ? [spa] : [],
    staff,
    services: c.services.filter((service) => spa?.services.includes(service.id)),
  }
}

export function scopedOrders(rows, role) {
  if(role?.role==='owner')return rows
  const visible=role?.role==='partner'?rows.filter(row=>row.mode==='spa'&&row.spaId===role.spaId):rows
  return visible.map(({redemption,...row})=>row)
}
