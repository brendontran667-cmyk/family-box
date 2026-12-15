import { test, expect } from '@playwright/test'
import { otp } from './otp.mjs'
import { bundleAdmin } from '../backend/build.mjs'
import worker from '../backend/worker.js'
import { database } from './db.mjs'
const url = 'https://operator.example.test'
async function admin(page, withOrder = false) {
  const env = database()
  env.ADMIN_JS = await bundleAdmin()
  const day = new Date(Date.now() + 86400000 + 7 * 3600000).toISOString().slice(0, 10)
  if (withOrder) {
    env.DB.prepare("INSERT INTO customers(id,created_at) VALUES ('test',0)").run()
    env.DB.prepare(
      `INSERT INTO bookings(id,customer,request_key,mode,area,service,duration,day,hour,start_at,end_at,price,name,phone,created_at,updated_at)
 VALUES (?,'test','sample','spa','TP. Buôn Ma Thuột',1,60,?,'12:00',?,?,460000,'Khách thử','0900000000',0,0)`,
    )
      .bind(
        crypto.randomUUID(),
        day,
        Date.parse(day + 'T12:00+07:00'),
        Date.parse(day + 'T13:00+07:00'),
      )
      .run()
  }
  const intercept = async (route) => {
    const req = route.request()
    const response = await worker.fetch(
      new Request(req.url(), {
        method: req.method(),
        headers: {
          ...req.headers(),
          origin: url,
          'oai-authenticated-user-id': 'owner',
          'oai-authenticated-user-email': env.OWNER_EMAIL,
        },
        body: req.postData() || undefined,
      }),
      env,
    )
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: await response.text(),
    })
  }
  await page.route(url + '/**', intercept)
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto(url + '/admin')
  await expect(page.getByText('Đang cập nhật…')).toHaveCount(0)
  return env
}

test('owner can review, approve a spa request and see its assigned technician', async ({
  page,
}) => {
  await admin(page, true)
  await expect(page.getByText('Khách thử', { exact: false })).toBeVisible()
  await page.getByLabel('Kỹ thuật viên').fill('Kỹ thuật viên thử')
  await page.getByLabel('Tên và địa chỉ spa').fill('Tiệm thử, Buôn Ma Thuột')
  await page.getByRole('button', { name: 'Duyệt lịch' }).click()
  await expect(page.locator('article').getByText('Đã xác nhận')).toBeVisible()
  await expect(page.getByText('Kỹ thuật viên · Kỹ thuật viên thử')).toBeVisible()
})
test('owner configures business, area, spa, staff and price on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const env = await admin(page)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  async function save() {
    await click('Lưu thay đổi')
    await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
    await expect(page.locator('.editor')).toHaveCount(0)
  }
  await click('Khu vực')
  const city = 'Địa danh hiển thị trên website'
  await click('Sửa TP. Buôn Ma Thuột')
  await expect(field(city)).toHaveValue('Buôn Ma Thuột, Đắk Lắk')
  await field(city).fill('Đắk Lắk')
  await expect(page.locator('.editor .note')).toContainText('TP. Buôn Ma Thuột, Đắk Lắk')
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/area-edit.png' })
  await save()
  await page.reload()
  await click('Khu vực')
  await expect(page.locator('main .note b')).toHaveText('Đắk Lắk')
  await click('Thêm khu vực')
  await field('Tên khu vực').fill('Tân Lợi')
  await save()
  await click('Spa')
  await click('Thêm spa')
  await field('Tên spa').fill('Spa thử')
  await field('Địa chỉ tiệm').fill('Địa chỉ kiểm thử')
  await field('60 phút').first().fill('455000')
  await save()
  await click('Kỹ thuật viên')
  await click('Thêm kỹ thuật viên')
  await field('Tên kỹ thuật viên').fill('Người thử')
  await field('Spa thử').check()
  await click('Thêm ca riêng')
  await field('Ngày').fill('2027-01-01')
  await save()
  await click('Lịch làm việc')
  await expect(page.getByText('Người thử')).toBeVisible()
  await click('Dịch vụ')
  await click('Sửa Massage toàn thân')
  await field('Tại nhà').first().fill('511000')
  await save()
  await click('Cấu hình chung')
  await click('Chỉnh sửa cấu hình')
  await expect(field(city)).toHaveValue('Đắk Lắk')
  await field('Tên thương hiệu').fill('FamilyBox Demo')
  await save()
  const data = await (await worker.fetch(new Request(url + '/catalog'), env)).json()
  expect(data.brand).toBe('FamilyBox Demo')
  expect(data.services[0].home[0]).toBe(511000)
  expect(data.spas[0].name).toBe('Spa thử')
  expect(data.spas[0].prices[0].price).toBe(455000)
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/config.png' })
  expect(data.managedStaff).toBe(true)
  expect(data.areas.at(-1).name).toBe('Tân Lợi')
  expect(data.city).toBe('Đắk Lắk')
  expect(data.areas[0]).not.toHaveProperty('city')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await click('Doanh thu')
  await expect(page.getByText('Tổng thu trực tiếp')).toBeVisible()
  await click('Đánh giá')
  await expect(page.getByText('Trung bình')).toBeVisible()
})
test('owner cancels, confirms and verifies deletions on a phone, then edits the remaining records', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const env = await admin(page)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const dialog = page.getByRole('dialog')
  const save = async () => {
    await click('Lưu thay đổi')
    await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
    await expect(page.getByText('Đang cập nhật…')).toHaveCount(0)
  }
  const add = async (type, name) => {
    await click('Thêm ' + type)
    await page.getByLabel('Tên ' + type, { exact: true }).fill(name)
    await save()
  }
  const remove = async (name) => {
    await click('Xóa ' + name)
    await expect(dialog).toContainText(name)
    await click('Xác nhận xóa')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Sửa ' + name, exact: true })).toHaveCount(0)
    await expect(page.getByText('Đang cập nhật…')).toHaveCount(0)
  }
  await click('Khu vực')
  await click('Xóa TP. Buôn Ma Thuột')
  await expect(dialog).toContainText('duy nhất đang mở')
  await expect(dialog.getByText('Xác nhận xóa')).toHaveCount(0)
  await click('Đóng')
  await add('khu vực', 'Khu vực A')
  await add('khu vực', 'Khu vực B')
  await click('Sửa Khu vực A')
  await page.getByLabel('Đang hoạt động').uncheck()
  await save()
  await click('Xóa Khu vực A')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await remove('Khu vực A')
  await click('Sửa Khu vực B')
  await page.getByLabel('Bán kính phục vụ (km)').fill('8')
  await save()
  await click('Kỹ thuật viên')
  await add('kỹ thuật viên', 'Mai An')
  await add('kỹ thuật viên', 'Minh Anh')
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/staff-list.png' })
  await click('Xóa Mai An')
  await expect(dialog.getByRole('button', { name: 'Hủy' })).toBeFocused()
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/delete-confirm.png' })
  await click('Hủy')
  await remove('Mai An')
  await click('Sửa Minh Anh')
  await page.getByLabel('Năm kinh nghiệm').fill('7')
  await save()
  await click('Lịch làm việc')
  await expect(page.getByText('Mai An')).toHaveCount(0)
  await expect(page.getByText('Minh Anh')).toBeVisible()
  await click('Kỹ thuật viên')
  await click('Xóa Minh Anh')
  await expect(dialog).toContainText('cuối cùng')
  await click('Hủy')
  await remove('Minh Anh')
  await page.reload()
  await click('Kỹ thuật viên')
  await expect(page.getByText(/Chưa có hồ sơ/)).toBeVisible()
  await add('kỹ thuật viên', 'Mai An')
  const saved = JSON.parse(env.DB.prepare('SELECT config FROM business').first().config)
  expect(saved.staff.map((t) => t.id)).toEqual([2])
  expect(saved.areas.map((a) => a.id)).toEqual([0, 2])
  expect(saved.areas[1].radius).toBe(8)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
test('customer picks an actual spa and shift, owner collects cash and reads one rating', async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(!baseURL?.startsWith('http://127.0.0.1:5188'), 'isolated database only')
  const env = await admin(page)
  const config = await worker.fetch(
    new Request(url + '/ops/config', {
      headers: {
        'oai-authenticated-user-id': 'owner',
        'oai-authenticated-user-email': env.OWNER_EMAIL,
      },
    }),
    env,
  )
  const c = await config.json()
  const common = {
    id: 0,
    active: true,
    phone: '',
    open: '09:00',
    close: '16:00',
    off: [],
    week: [0, 1, 2, 3, 4, 5, 6],
    services: [0],
  }
  c.spas = [
    {
      ...common,
      name: 'Mộc Kiểm Thử',
      address: 'Địa chỉ kiểm thử',
      rooms: 1,
      area: 0,
      share: 10,
      prices: [{ service: 0, duration: 60, price: 455000 }],
    },
  ]
  c.staff = [
    {
      ...common,
      name: 'Thử nghiệm A',
      areas: [0],
      spas: [0],
      years: 6,
      bio: 'Thử',
      shifts: [],
      home: true,
      share: 68,
      lat: 12.684,
      lng: 108.05,
    },
  ]
  const put = await worker.fetch(
    new Request(url + '/ops/config', {
      method: 'POST',
      body: JSON.stringify(c),
      headers: {
        origin: url,
        'content-type': 'application/json',
        'oai-authenticated-user-id': 'owner',
        'oai-authenticated-user-email': env.OWNER_EMAIL,
      },
    }),
    env,
  )
  expect(put.status).toBe(200)
  const client = await context.newPage()
  await client.route('http://127.0.0.1:8788/**', async (route) => {
    const r = route.request()
    const res = await worker.fetch(
      new Request(r.url(), {
        method: r.method(),
        headers: r.headers(),
        body: r.postData() || undefined,
      }),
      env,
    )
    await route.fulfill({
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: await res.text(),
    })
  })
  await client.goto('./')
  const modal = client.getByRole('dialog')
  const customer = (name) => modal.getByRole('button', { name }).click()
  const op = (name) => page.getByRole('button', { name, exact: true }).click()
  await client.getByRole('button', { name: /Chọn giờ hẹn/ }).click()
  await customer(/Tại spa/)
  await modal.getByLabel('Ngày hẹn').selectOption({ index: 1 })
  await expect(modal).toContainText('455.000đ')
  await customer(/Thử nghiệm A lúc 12:00/)
  await customer(/Tạo tài khoản/)
  await modal.locator('summary').click()
  const key = await modal.locator('code').textContent()
  await modal.getByLabel('Mã OTP').fill(otp(key))
  await customer('Xác thực tài khoản')
  await modal.getByLabel('Họ và tên').fill('Thử nghiệm')
  await modal.getByLabel('Số điện thoại').fill('0900000000')
  await customer('Gửi yêu cầu đặt lịch')
  await expect(modal).toContainText('Đã nhận yêu cầu')
  await op('Tải lại')
  await expect(page.getByText('Thử nghiệm', { exact: true })).toBeVisible()
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/operator.png' })
  await op('Duyệt lịch')
  await expect(page.locator('article').getByText('Đã xác nhận')).toBeVisible()
  env.DB.prepare('UPDATE bookings SET start_at=?,end_at=?')
    .bind(Date.now() - 7200000, Date.now() - 60000)
    .run()
  await op('Tải lại')
  await page.getByLabel('Tip cho kỹ thuật viên').fill('20000')
  await op('Đã thu 475.000đ')
  await expect(page.getByText('Chưa có đơn phù hợp')).toBeVisible()
  await customer('Xem lịch hẹn của tôi')
  await customer('5 sao')
  await modal.getByLabel('Nhận xét riêng').fill('Dịch vụ tốt')
  await customer('Gửi đánh giá')
  await expect(modal).toContainText('5/5')
  await op('Doanh thu')
  await expect(page.locator('.metrics').getByText('475.000đ')).toBeVisible()
  await op('Đánh dấu đã đối soát')
  await expect(page.getByText(/Đã đối soát ·/)).toBeVisible()
  await op('Đánh giá')
  await expect(page.getByText('Dịch vụ tốt')).toBeVisible()
})
