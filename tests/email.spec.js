import { test, expect } from '@playwright/test'
import { adminPage } from '../backend/admin.js'
import { bundleAdmin } from '../backend/build.mjs'
import { settings, publicConfig } from '../backend/business.js'
import { database } from './db.mjs'
const web = {
  apiKey: 'local-test-key',
  projectId: 'tn-spa-bmt-667',
  appId: 'test',
  authDomain: 'tn-spa-bmt-667.firebaseapp.com',
}
const email = 'spa@example.test'
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const user = {
  localId: 'test'.repeat(7),
  email,
  providerUserInfo: [{ providerId: 'password', email }],
}
async function stub(page) {
  let verified = false
  const sent = []
  function idToken() {
    const now = Math.floor(Date.now() / 1000)
    const part = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
    return (
      part({ alg: 'test' }) +
      '.' +
      part({
        iat: now,
        exp: now + 3600,
        sub: user.localId,
        email,
        email_verified: verified,
        auth_time: now,
      }) +
      '.test'
    )
  }
  await page.route('https://*.googleapis.com/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('sendOobCode')) sent.push(route.request().postDataJSON().requestType)
    let json = {
      ...user,
      idToken: idToken(),
      expiresIn: '3600',
      refreshToken: 'localtest',
      registered: true,
    }
    if (path.endsWith(':lookup')) json = { users: [{ ...user, emailVerified: verified }] }
    if (path.endsWith('/token'))
      json = {
        access_token: idToken(),
        expires_in: '3600',
        refresh_token: 'localtest',
        id_token: idToken(),
        user_id: user.localId,
        project_id: web.projectId,
      }
    await route.fulfill({ json })
  })
  return {
    verify: () => {
      verified = true
    },
    sent,
  }
}
test('customer registers, verifies, starts a session, signs out, requests a password reset', async ({
  page,
}) => {
  test.skip(!!process.env.LIVE_CHECK)
  const auth = await stub(page)
  const c = publicConfig(await settings(database()))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/catalog', (r) => r.fulfill({ json: { ...c, firebase: web } }))
  await page.route('**/logout', (r) => r.fulfill({ json: { ok: true } }))
  let liked = []
  await page.route('**/favorites', (r) => {
    if (r.request().method() === 'POST') {
      const data = r.request().postDataJSON()
      liked = data.enabled ? [data.service] : []
    }
    return r.fulfill({ json: liked })
  })
  await page.route('**/bookings', (r) => r.fulfill({ json: [] }))
  await page.route('**/identity', (r) => r.fulfill({ json: { id: user.localId, email } }))
  await page.goto('./')
  await click(page, 'Lịch hẹn của tôi')
  await click(page, 'Lần đầu? Tạo tài khoản')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('ExampleTestOnly')
  await click(page, 'Đăng ký và gửi email xác nhận')
  await expect(page.getByText(/Đã gửi thư xác nhận/)).toBeVisible()
  expect(auth.sent).toEqual(['VERIFY_EMAIL'])
  await click(page, 'Tôi đã xác nhận email')
  await expect(page.getByText(/Chưa thấy xác nhận/)).toBeVisible()
  auth.verify()
  await click(page, 'Tôi đã xác nhận email')
  await expect(page.locator('.account').getByText(email, { exact: true })).toBeVisible()
  await click(page, 'Đóng')
  await click(page, 'Yêu thích Massage toàn thân')
  await expect(page.getByRole('button', { name: 'Yêu thích Massage toàn thân' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.reload()
  await expect(page.getByRole('button', { name: 'Yêu thích Massage toàn thân' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await click(page, 'Lịch hẹn của tôi')
  await click(page, 'Đăng xuất')
  await click(page, 'Lịch hẹn của tôi')
  await click(page, 'Quên mật khẩu?')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await click(page, 'Gửi liên kết đặt lại')
  await expect(page.getByText(/Nếu email đã đăng ký/)).toBeVisible()
  expect(auth.sent).toEqual(['VERIFY_EMAIL', 'PASSWORD_RESET'])
})
test('owner signs in through the email form and protected API before viewing services', async ({
  page,
}) => {
  const auth = await stub(page)
  auth.verify()
  const env = database(),
    c = await settings(env)
  const html = adminPage(true, await bundleAdmin(), c.brand, 'services', web)
  const host = 'https://admin.example.test'
  await page.route(host + '/admin**', async (r) =>
    r.fulfill({ body: await html.text(), headers: Object.fromEntries(html.headers) }),
  )
  await page.route(host + '/ops/**', async (r) => {
    const req = r.request()
    expect(req.headers()['x-familybox-session']).toBeTruthy()
    await r.fulfill({
      json: req.url().endsWith('config') ? c : req.url().endsWith('identity') ? { email } : [],
    })
  })
  await page.goto(host + '/admin?view=services')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('ExampleTestOnly')
  await click(page, 'Đăng nhập')
  await expect(page.getByRole('button', { name: 'Xóa Massage chân' })).toBeVisible()
})
