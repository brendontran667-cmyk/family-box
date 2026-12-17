import { check } from './auth.js'
import { partnerChannel } from './push.js'

const internalUid = 'o0Elew4L5xZAn9CPgwNx1P882eU2'
const emailOf = (s) => typeof s === 'string' ? s.trim().toLowerCase() : ''
const internal = (u) => u.uid === internalUid || emailOf(u.email).endsWith('@tn-spa.invalid')
const protectedAccount = (env, u) => internal(u) || emailOf(u.email) === emailOf(env.OWNER_EMAIL)
const roles = ['customer', 'technician', 'partner', 'dispatcher']
const uidOK = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(s)
const emailOK = (s) => s.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)
const passwordOK = (s) => typeof s === 'string' && s.length >= 8 && s.length <= 128

function describe(env, u, business, access) {
  const email = emailOf(u.email)
  const tech = business.staff.find(t => email && emailOf(t.loginEmail) === email)
  const grant = access.users?.find(r => email && r.email === email && r.active)
  return {
    uid: u.uid, email, name: u.displayName || '', disabled: !!u.disabled,
    verified: !!u.emailVerified, lastSignIn: u.metadata?.lastSignInTime || '',
    role: tech ? 'technician' : grant?.role || 'customer',
    techId: tech?.id ?? null, spaId: grant?.spaId ?? null,
    protected: protectedAccount(env, u),
  }
}
function authError(e) {
  if (e.status) throw e
  if (e.code === 'auth/email-already-exists') check(false, 409, 'Email đã có tài khoản.')
  if (e.code === 'auth/user-not-found') check(false, 404, 'Không tìm thấy tài khoản.')
  if (['auth/invalid-email','auth/invalid-password','auth/invalid-display-name'].includes(e.code))
    check(false, 400, 'Kiểm tra email, tên và mật khẩu.')
  check(false, 503, 'Chưa thể cập nhật tài khoản Firebase. Vui lòng thử lại.')
}

export async function manageAccounts(env, actor, body, pageToken, now) {
  check(env.authAdmin, 503, 'Dịch vụ quản lý tài khoản chưa sẵn sàng.')
  const store = env.store
  const [businessSnap, accessSnap] = await Promise.all([
    store.snapshot('system/business'), store.snapshot('system/access'),
  ])
  check(businessSnap, 503, 'Chưa có cấu hình kinh doanh.')
  const c = structuredClone(businessSnap.data)
  const access = structuredClone(accessSnap?.data ?? { users: [] })
  access.users ??= []
  if (!body) {
    check(!pageToken || (typeof pageToken === 'string' && pageToken.length <= 2048), 400, 'Trang không hợp lệ.')
    let page
    try { page = await env.authAdmin.listUsers(100, pageToken || undefined) } catch (e) { authError(e) }
    return {
      users: page.users.filter(u => !internal(u) && u.email).map(u => describe(env, u, c, access)),
      nextPageToken: page.pageToken || null,
    }
  }
  const action = body.action
  check(['create', 'update', 'delete'].includes(action), 400, 'Thao tác tài khoản không hợp lệ.')
  let user
  if (action !== 'create') {
    check(uidOK(body.uid), 400, 'Mã tài khoản không hợp lệ.')
    try { user = await env.authAdmin.getUser(body.uid) } catch (e) { authError(e) }
    check(!protectedAccount(env, user) && user.uid !== actor.id, 403, 'Không thể sửa hoặc xóa tài khoản chủ nền tảng hay tài khoản hệ thống.')
  }
  const oldEmail = emailOf(user?.email)
  const email = action === 'delete' ? oldEmail : emailOf(body.email)
  check(emailOK(email) && !email.endsWith('@tn-spa.invalid') && email !== emailOf(env.OWNER_EMAIL),
    400, 'Email không hợp lệ hoặc được dành riêng.')
  const role = action === 'delete' ? 'customer' : body.role
  check(roles.includes(role), 400, 'Chọn vai trò tài khoản.')
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  check(name.length <= 80 && !/[\u0000-\u001f]/.test(name), 400, 'Tên không hợp lệ.')
  if (action === 'create' || body.password)
    check(passwordOK(body.password), 400, 'Mật khẩu cần từ 8 đến 128 ký tự.')
  if (action !== 'delete') {
    check(typeof body.disabled === 'boolean', 400, 'Trạng thái không hợp lệ.')
    if (role === 'technician')
      check(c.staff.some(t => t.id === body.techId && t.active &&
        (!t.loginEmail || [oldEmail, email].includes(emailOf(t.loginEmail)))),
        409, 'Chọn hồ sơ KTV đang hoạt động và chưa liên kết tài khoản khác.')
    if (role === 'partner')
      check(c.spas.some(s => s.id === body.spaId && s.active && !s.deleted), 400, 'Chọn spa đang hoạt động.')
    if (user && !user.emailVerified && email === oldEmail)
      check(body.approveEmail === true || body.disabled, 400, 'Hãy xác nhận cấp quyền bỏ qua xác minh email hoặc khóa tài khoản.')
  }
  const bound = (e) => c.staff.some(t => emailOf(t.loginEmail) === e) || access.users.some(r => r.email === e)
  if (email !== oldEmail) check(!bound(email), 409, 'Email đã được liên kết trong hệ thống. Hãy gỡ liên kết cũ trước.')

  const changes = []
  let staffChanged = false
  for (const t of c.staff) {
    const link = role === 'technician' && t.id === body.techId && action !== 'delete'
    const prev = emailOf(t.loginEmail)
    if ((prev && prev === oldEmail && !link) || (link && prev !== email)) {
      changes.push(['pushDevices/tech-' + t.id + (t.pushGeneration ? '-' + t.pushGeneration : ''), null])
      t.loginEmail = link ? email : ''
      t.pushGeneration = crypto.randomUUID()
      staffChanged = true
    }
    if (action === 'update' && body.disabled && !user.disabled && prev === oldEmail && prev) {
      changes.push(['pushDevices/tech-' + t.id + (t.pushGeneration ? '-' + t.pushGeneration : ''), null])
      t.pushGeneration = crypto.randomUUID()
      staffChanged = true
    }
  }
  const keep = action === 'update' && email === oldEmail
    ? access.users.find(r => r.email === email && r.active && r.role === role &&
      (role !== 'partner' || r.spaId === body.spaId))
    : null
  const removed = access.users.filter(r => r !== keep && (r.email === oldEmail || r.email === email))
  access.users = access.users.filter(r => !removed.includes(r))
  for (const r of removed) if (r.role === 'partner')
    changes.push(['pushDevices/' + partnerChannel(r), null])
  if (keep?.role === 'partner' && body.disabled && !user.disabled)
    changes.push(['pushDevices/' + partnerChannel(keep), null])
  if (['partner', 'dispatcher'].includes(role) && action !== 'delete' && !keep) {
    check(access.users.length < 100, 400, 'Đã đạt giới hạn tài khoản điều phối và đối tác.')
    access.users.push({ email, role, spaId: role === 'partner' ? body.spaId : null,
      active: true, channel: crypto.randomUUID(), updated_at: now })
  }
  if (staffChanged) {
    c.version = (c.version ?? 0) + 1
    changes.push(['system/business', c, businessSnap.time])
  }
  changes.push(['system/access', access, accessSnap?.time ?? false])
  changes.push(['audit/' + crypto.randomUUID(), {
    at: now, actor: actor.email, ref: user?.uid || email,
    event: ({ create: 'Tạo tài khoản', update: 'Cập nhật tài khoản', delete: 'Xóa tài khoản' })[action] + ' · ' + email,
  }, false])

  let prepared = false, committed = false
  try {
    if (action === 'create') {
      user = await env.authAdmin.createUser({ email, password: body.password, displayName: name || undefined,
        emailVerified: true, disabled: true })
      prepared = true
    } else {
      await env.authAdmin.updateUser(user.uid, { disabled: true,
        ...(action === 'update' ? { email, emailVerified: email !== oldEmail || user.emailVerified || body.approveEmail === true,
          displayName: name || null } : {}) })
      prepared = true
      await env.authAdmin.revokeRefreshTokens(user.uid)
    }
    await store.save(...changes)
    committed = true
    if (action === 'delete') {
      await env.authAdmin.deleteUser(user.uid)
      await store.commit([['customers/' + user.uid, null]])
    } else {
      await env.authAdmin.updateUser(user.uid, {
        disabled: body.disabled,
        ...(action === 'update' && body.password ? { password: body.password } : {}),
      })
    }
    return { ok: true }
  } catch (e) {
    if (prepared && !committed) {
      try {
        if (action === 'create') await env.authAdmin.deleteUser(user.uid)
        else await env.authAdmin.updateUser(user.uid, {
          email: user.email, emailVerified: user.emailVerified, displayName: user.displayName || null, disabled: user.disabled,
        })
      } catch {
        check(false, 503, 'Tài khoản đang bị khóa tạm. Hãy kiểm tra trong Firebase Authentication.')
      }
    }
    if (committed) check(false, 503, 'Quyền đã cập nhật nhưng Firebase chưa hoàn tất. Hãy kiểm tra tài khoản và thử lại.')
    authError(e)
  }
}
