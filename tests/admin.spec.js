import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { otp } from './otp.mjs'
import { bundleAdmin } from '../backend/build.mjs'
import worker from '../backend/worker.js'
import { database } from './db.mjs'
const url = 'https://operator.example.test'
async function clickControl(page, name) {
  const picker = page.locator('.section-picker select')
  if (await picker.isVisible() && await picker.getByRole('option', { name, exact: true }).count()) {
    await picker.selectOption({ label: name })
    return
  }
  await page.getByRole('button', { name, exact: true }).click()
}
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
    if (new URL(req.url()).pathname === '/ops/locate') {
      return route.fulfill({ json: { label: 'Buôn Ma Thuột', lat: 12.68, lng: 108.04 } })
    }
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
      body: req.resourceType()==='document'?(await response.text()).replace('</style>',()=>readFileSync('src/service-details.css','utf8')+readFileSync('node_modules/leaflet/dist/leaflet.css','utf8')+'</style>'):Buffer.from(await response.arrayBuffer()),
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
  const click = (name) => clickControl(page, name)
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
  await click('Xem tâm và thử bán kính')
  await page.locator('.editor .trip-map').click({position:{x:132,y:114},timeout:4000})
  await expect(page.locator('.editor')).toContainText('Trong vùng')
  await click('Đóng bản đồ')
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
  await page.getByText(/Xem thử chia tiền/).click()
  await page.getByRole('combobox',{name:'Số khách thử'}).selectOption('3')
  await field('Tip thử').fill('10001')
  await expect(page.locator('.editor')).toContainText('510.001đ')
  await expect(page.locator('.editor')).toContainText('tip 3.334đ')
  await click('Ghim điểm xuất phát')
  await page.locator('.editor .trip-map').click({position:{x:132,y:114},timeout:4000})
  await page.getByRole('button',{name:'Thử điểm khách'}).click({timeout:3000})
  await page.locator('.editor .trip-map').click({position:{x:132,y:114},timeout:4000})
  await expect(page.locator('.editor')).toContainText('Thứ tự theo khoảng cách')
  await click('Đóng bản đồ')
  await click('Thêm ca riêng')
  await field('Ngày').fill('2027-01-01')
  await save()
  await page.getByText('Phân vùng và kiểm tra nhân sự').click()
  await expect(page.locator('details').filter({hasText:'Phân vùng và kiểm tra nhân sự'})).toContainText('Người thử')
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
  await expect(page.locator('.metric').getByText('Trung bình')).toBeVisible()
})
test('owner cancels, confirms and verifies deletions on a phone, then edits the remaining records', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const env = await admin(page)
  const click = (name) => clickControl(page, name)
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
test('owner previews and publishes colors, text and uploaded photos to the customer website', async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(!baseURL?.startsWith('http://127.0.0.1:5188'), 'isolated database only')
  await page.setViewportSize({ width: 1440, height: 950 })
  const env = await admin(page)
  const click = (name) => clickControl(page, name)
  const field = (name) => page.getByLabel(name, { exact: true })
  const upload = async (name, file = 'public/images/spa.webp') => {
    await field(name).setInputFiles(file)
    await expect(page.getByRole('button', { name: 'Gỡ ' + name.toLowerCase() })).toBeEnabled()
  }
  const save = async () => {
    await click('Lưu thay đổi')
    await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
    await expect(page.getByText('Đang cập nhật…')).toHaveCount(0)
  }
  await click('Giao diện')
  await expect(page.locator('.sample-top')).toContainText('FamilyBox')
  await field('Tên thương hiệu').fill('An Nhiên Spa')
  await click('Biển đêm')
  await expect(page.locator('.sample')).toHaveCSS('background-color', 'rgb(16, 41, 53)')
  await field('Mã màu nền').fill('#121212')
  await expect(page.locator('.sample')).toHaveCSS('background-color', 'rgb(18, 18, 18)')
  await click('Đất nung')
  await field('Tiêu đề chính').fill('Thư giãn trọn vẹn')
  await field('Dòng nhấn').fill('giữa lòng phố núi')
  await field('Hiện dải tiện ích dưới danh sách dịch vụ').uncheck()
  await field('Logo').setInputFiles({
    name: 'test.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg/>'),
  })
  await expect(page.getByRole('alert')).toContainText('JPG')
  await upload('Logo')
  await upload('Ảnh bìa')
  await expect(page.locator('.sample-hero')).toContainText('Thư giãn trọn vẹn')
  await expect(page.locator('.sample')).toHaveCSS('background-color', 'rgb(255, 244, 233)')
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/appearance.png' })
  await click('Điện thoại')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(page.locator('.sample.phone')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  if (process.env.SNAPSHOTS) await page.screenshot({ path: '.tmp/design-mobile.png' })
  const catalog = async () => (await worker.fetch(new Request(url + '/catalog'), env)).json()
  expect((await catalog()).brand).toBe('FamilyBox')
  await click('Lưu giao diện')
  await expect(page.getByText('Đã cập nhật giao diện website.')).toBeVisible()
  await page.reload()
  await expect(page.locator('main h1')).toHaveText('Giao diện')
  await expect(field('Tên thương hiệu')).toHaveValue('An Nhiên Spa')
  await expect(page.locator('.thumb.hero img')).toHaveJSProperty('complete', true)
  expect(await page.locator('.thumb.hero img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(
    0,
  )
  await click('Dịch vụ')
  await click('Sửa Massage toàn thân')
  await upload('Ảnh dịch vụ', 'public/images/services.webp')
  await save()
  await click('Spa')
  await click('Thêm spa')
  await field('Tên spa').fill('Spa mẫu')
  await field('Địa chỉ tiệm').fill('Địa chỉ thử nghiệm')
  await upload('Ảnh spa')
  await save()
  await click('Kỹ thuật viên')
  await click('Thêm kỹ thuật viên')
  await field('Tên kỹ thuật viên').fill('Mẫu A')
  await field('Spa mẫu').check()
  await upload('Ảnh kỹ thuật viên')
  await save()
  const data = await catalog()
  expect(data.theme.hero).toMatch(/\.jpg$/)
  expect(data.theme.logo).toMatch(/\.png$/)
  expect(data.staff).toBeUndefined()
  expect(JSON.stringify(data)).not.toContain('base64')
  const client = await context.newPage()
  await client.route('http://127.0.0.1:8788/**', async (route) => {
    const request = route.request()
    const response = await worker.fetch(
      new Request(request.url(), {
        method: request.method(),
        headers: request.headers(),
        body: request.postData() || undefined,
      }),
      env,
    )
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: Buffer.from(await response.arrayBuffer()),
    })
  })
  await client.setViewportSize({ width: 390, height: 844 })
  await client.goto('./')
  await expect(client.locator('h1')).toContainText('Thư giãn trọn vẹn')
  await expect(client.locator('header .brand')).toContainText('An Nhiên Spa')
  await expect(client.locator('.benefits')).toHaveCount(0)
  await expect(client.locator('html')).toHaveClass('custom-cover')
  await expect(client.locator('.finder .primary')).toHaveCSS('background-color', 'rgb(153, 72, 50)')
  await client
    .locator('.card-main .picture img')
    .first()
    .evaluate((img) => img.decode())
  if (process.env.SNAPSHOTS) await client.screenshot({ path: '.tmp/custom.png' })
  await client.locator('.finder .primary').click()
  const modal = client.getByRole('dialog')
  await modal.locator('.day-strip button').nth(1).click()
  await modal.getByRole('button',{name:'Theo kỹ thuật viên'}).click()
  await expect(modal.locator('.portrait')).toHaveAttribute('alt', 'Ảnh kỹ thuật viên Mẫu A')
  await modal.locator('.portrait').evaluate((img) => img.decode())
  await modal.getByRole('button', { name: /Tại spa/ }).click()
  await modal.locator('.spa-details img').evaluate((img) => img.decode())
  await client.close()
  await click('Giao diện')
  await click('Khôi phục giao diện mặc định')
  await click('Hủy thay đổi')
  await expect(field('Tiêu đề chính')).toHaveValue('Thư giãn trọn vẹn')
  await click('Khôi phục giao diện mặc định')
  await click('Lưu giao diện')
  await expect(page.getByText('Đã cập nhật giao diện website.')).toBeVisible()
  const restored = await catalog()
  expect(restored.brand).toBe('An Nhiên Spa')
  expect(restored.theme.hero).toBe('')
  expect(restored.services[0].image).toBe(data.services[0].image)
  // The previous version must remain recoverable but no longer be publicly readable.
  expect(await env.BUCKET.get('images/' + data.theme.hero)).not.toBeNull()
  expect((await worker.fetch(new Request(url+'/media/'+data.theme.hero),env)).status).toBe(404)
  await page.getByRole('button',{name:/Khôi phục bản/}).first().click()
  await expect.poll(async()=>(await catalog()).theme.hero).toBe(data.theme.hero)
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
  const op = (name) => clickControl(page, name)
  await client.getByRole('button', { name: /Chọn giờ hẹn/ }).click()
  await customer(/Tại spa/)
  await modal.locator('.day-strip button').nth(1).click()
  await modal.getByRole('button',{name:'Theo kỹ thuật viên'}).click()
  await expect(modal).toContainText('455.000đ')
  await customer(/Thử nghiệm A lúc 12:00/)
  await customer(/Tạo tài khoản/)
  await modal.locator('summary').click()
  const key = await modal.locator('code').textContent()
  await modal.getByLabel('Mã OTP').fill(otp(key))
  await customer('Xác thực tài khoản')
  await modal.getByLabel('Họ và tên').fill('Thử nghiệm')
  await modal.getByLabel('Số điện thoại').fill('0900000000')
  await modal.getByRole('checkbox', { name: /đồng ý/i }).check()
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

test('mobile owner can cancel then confirm deletion of a service and reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await admin(page)
  const click = (name) => clickControl(page, name)
  await click('Dịch vụ')
  await click('Xóa Massage cổ vai gáy')
  await click('Hủy')
  await click('Xóa Massage cổ vai gáy')
  await click('Xác nhận xóa')
  await expect(page.getByText(/Đã xóa dịch vụ/)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sửa Massage chân' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xóa Massage cổ vai gáy' })).toHaveCount(0)
})

test('owner edits and persists the repeat booking fee', async ({ page }) => {
  await admin(page)
  const click = name => clickControl(page, name)
  await click('Cấu hình chung')
  await click('Chỉnh sửa cấu hình')
  const field = page.getByLabel(/Phí nền tảng khi đặt lại/)
  await expect(field).toHaveValue('5')
  await field.fill('8')
  await expect(page.getByText(/tiệm nhận 42%/)).toBeVisible()
  await click('Lưu thay đổi')
  await expect(page.getByText(/Phí đặt lại cùng tiệm 8%/)).toBeVisible()
  await page.reload()
  await click('Cấu hình chung')
  await click('Chỉnh sửa cấu hình')
  await expect(field).toHaveValue('8')
})

test('mobile customer manages a reminder, opens the old therapist schedule and submits a repeat booking', async ({page,baseURL}) => {
  test.skip(!baseURL?.startsWith('http://127.0.0.1:5188'))
  await page.setViewportSize({width:390,height:844})
  const api = 'http://127.0.0.1:8788'
  const catalog = await (await page.request.get(api+'/catalog')).json()
  const id = crypto.randomUUID()
  const day = new Date(Date.now()+7*3600000).toISOString().slice(0,10)
  const b = {id,mode:'spa',spaId:0,service:0,area:catalog.areas[0].name,day,hour:'08:00',
    duration:60,technician:'Mai',techId:0,price:500000,status:'confirmed',paidAt:Date.now(),venue:'Spa A',label:catalog.services[0].name}
  const spas = [0,1].map(i=>({id:i,name:'Spa '+i,area:catalog.areas[0].id,services:[0],rooms:2,address:'Địa chỉ thử'}))
  let submitted
  await page.addInitScript(()=>sessionStorage.setItem('familybox:session:v2',JSON.stringify({
    id:'customer',token:'local',email:'guest@example.test',expires:Date.now()+3600000
  })))
  await page.route(api+'/**',async route=>{
    const req=route.request()
    const path=new URL(req.url()).pathname
    const respond=json=>route.fulfill({json})
    if(path==='/catalog') return respond({...catalog,managedStaff:true,managedSpas:true,spas})
    if(path.endsWith('/reminder')) {
      b.remindDay=req.postDataJSON().day
      return respond({day:b.remindDay})
    }
    if(path==='/bookings' && req.method()==='POST') {
      submitted=req.postDataJSON()
      return respond({...b,...submitted,id:crypto.randomUUID(),status:'pending',paidAt:null})
    }
    if(path==='/bookings') return respond([b])
    if(path==='/availability') return respond({version:catalog.version,slots:[
      {hour:'10:00',options:[{spaId:0,techId:1,name:'Lan'}]},
      {hour:'12:00',options:[{spaId:0,techId:1,name:'Lan'},{spaId:0,techId:0,name:'Mai'}]}
    ]})
    return respond([])
  })
  await page.goto('./?history=1')
  const modal=page.getByRole('dialog')
  const click=name=>modal.getByRole('button',{name}).click()
  await click('Nhắc tôi sau')
  const date=modal.locator('.return-visit input')
  await date.fill(await date.getAttribute('min'))
  await click('Lưu lời nhắc')
  await click('Đổi ngày nhắc')
  await date.fill(await date.getAttribute('max'))
  await click('Lưu lời nhắc')
  await click('Hủy nhắc')
  await expect(modal.getByText('Nhắc tôi sau')).toBeVisible()
  expect(b.remindDay).toBeNull()
  await click(/Đặt lại cùng tiệm/)
  await expect(modal.locator('.spa-picker select')).toHaveValue('0')
  await expect(modal.getByRole('button',{name:'Chọn lúc 12:00'})).toBeVisible()
  await expect(modal.getByRole('button',{name:'Chọn lúc 10:00'})).toHaveCount(0)
  await click('Xem tất cả KTV')
  await expect(modal.getByRole('button',{name:'Chọn lúc 10:00'})).toBeVisible()
  await page.goto('./?history=1&rebook='+id)
  await expect(modal.getByText(/Kỹ thuật viên · Mai/)).toBeVisible()
  await modal.locator('.day-strip button').nth(2).click()
  await click('Chọn lúc 12:00')
  await modal.getByLabel('Họ và tên').fill('Khách thử')
  await modal.getByLabel('Số điện thoại').fill('0900000000')
  await modal.getByRole('checkbox',{name:/đồng ý/i}).check()
  await click('Gửi yêu cầu đặt lịch')
  await expect(modal).toContainText('Đã nhận yêu cầu')
  expect(submitted).toMatchObject({spaId:0,techId:0,mode:'spa',hour:'12:00'})
})

test('published appearance updates the open guest tab without losing selections', async ({page,context,baseURL})=>{
  test.skip(!baseURL?.startsWith('http://127.0.0.1:5188'))
  const env=await admin(page)
  const client=await context.newPage()
  await client.route('http://127.0.0.1:8788/**',async route=>{
    const r=route.request()
    const res=await worker.fetch(new Request(r.url(),{headers:r.headers(),method:r.method(),body:r.postData()||undefined}),env)
    await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())})
  })
  await client.goto('./')
  await expect(client.locator('.begin')).toBeVisible()
  await client.locator('.booking-strip .switch').getByText('Tại spa').click()
  await client.evaluate(()=>window.appearanceSentinel=1)
  await clickControl(page,'Giao diện')
  const field=name=>page.getByLabel(name,{exact:true})
  const save=async()=>{
    await clickControl(page,'Lưu giao diện')
    await expect(page.getByText('Đã cập nhật giao diện website.')).toBeVisible()
    await client.bringToFront()
    await client.evaluate(()=>window.dispatchEvent(new Event('focus')))
  }
  await field('Tiêu đề chính').fill('Hãy để chúng tôi')
  await field('Dòng nhấn').fill('chăm sóc bạn!')
  await field('Lời giới thiệu').fill('Thư giãn ở Buôn Ma Thuột')
  await field('Thông điệp ngắn').fill('Đặt lịch hôm nay')
  await field('Tiêu đề danh sách dịch vụ').fill('Lựa chọn của bạn')
  await field('Kiểu chữ tiêu đề').selectOption('sans')
  await clickControl(page,'Biển đêm')
  await field('Ảnh bìa').setInputFiles('public/images/spa.webp')
  await expect(page.getByRole('button',{name:'Gỡ ảnh bìa'})).toBeEnabled()
  await page.getByLabel(/Vị trí ngang/).fill('23')
  await page.getByLabel(/Vị trí dọc/).fill('71')
  await expect(client.locator('h1')).not.toContainText('Hãy để chúng tôi')
  await save()
  await expect(client.locator('h1')).toContainText('Hãy để chúng tôi')
  await expect(client.locator('h1 em')).toHaveText('chăm sóc bạn!')
  await expect(client.locator('.intro p')).toContainText('Thư giãn ở Buôn Ma Thuột · Đặt lịch hôm nay')
  await expect(client.locator('#dich-vu h2')).toHaveText('Lựa chọn của bạn')
  await expect(client.locator('#top')).toHaveCSS('background-color','rgb(16, 41, 53)')
  await expect(client.locator('.begin')).toHaveCSS('background-color','rgb(25, 95, 120)')
  await expect(client.locator('h1')).toHaveCSS('font-family',/Be Vietnam Pro/)
  await expect(client.locator('html')).toHaveClass('custom-cover')
  for(const width of [1440,390,320]){
    await client.setViewportSize({width,height:844})
    expect(await client.locator('.hero').evaluate(el=>getComputedStyle(el,'::before').backgroundPosition)).toContain('23% 71%')
    expect(await client.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    if(process.env.THEME_SHOTS)await client.screenshot({path:'.tmp/appearance-'+width+'.png'})
  }
  await client.locator('.begin').click()
  await page.bringToFront()
  await field('Lời giới thiệu').fill('')
  await field('Thông điệp ngắn').fill('Chỉ đổi thông điệp')
  await page.getByRole('button',{name:'Gỡ ảnh bìa'}).click()
  await save()
  await expect(client.locator('.intro p')).toHaveText('Chỉ đổi thông điệp')
  await expect(client.locator('html')).not.toHaveClass('custom-cover')
  await expect(client.getByRole('dialog')).toBeVisible()
  await expect(client.locator('.booking-strip [aria-pressed=true]')).toContainText('Tại spa')
  expect(await client.evaluate(()=>window.appearanceSentinel)).toBe(1)
  await client.close()
})

test('3A daily tasks and custom storefront controls on narrow phones',async({page})=>{
 await page.setViewportSize({width:390,height:860})
 await admin(page,true)
 await clickControl(page,'Trung tâm vận hành')
 await expect(page.locator('.daily')).toContainText('Sao lưu thủ công')
 await expect(page.locator('.daily')).toContainText('Chờ duyệt')
 await page.getByText('Kiểm tra tệp và lịch sử trên máy này').click()
 const check={at:Date.now()-1000,project:'tn-spa-bmt-667',sha256:'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'}
 await page.locator('input[name=check]').setInputFiles({name:'file.check.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(check))})
 for(const value of ['bad','abc']){
  await page.locator('input[name=file]').setInputFiles({name:'file.bin',mimeType:'application/octet-stream',buffer:Buffer.from(value)})
  await clickControl(page,'Kiểm tra tệp')
  await expect(page.locator('.daily')).toContainText(value==='abc'?'Tệp khớp mã':'Không thể xác minh')
 }
 await clickControl(page,'Giao diện')
 await page.getByLabel('Nút đặt lịch',{exact:true}).fill('Chọn buổi thư giãn')
 await expect(page.locator('.sample-cta')).toHaveText('Chọn buổi thư giãn →')
 await page.getByLabel('Hiện Spa gần bạn').uncheck()
 await clickControl(page,'Lưu giao diện')
 await expect(page.getByText('Đã cập nhật giao diện website.')).toBeVisible()
 await page.getByRole('button',{name:/Khôi phục bản/}).first().click()
 await expect(page.getByLabel('Hiện Spa gần bạn')).toBeChecked()
 await expect(page.getByLabel('Nút đặt lịch',{exact:true})).toHaveValue('Đặt lịch ngay')
})

test('service editor publishes ordered steps, gallery and localized content and duplicates inactive',async({page,context,baseURL})=>{
 test.skip(!baseURL?.startsWith('http://127.0.0.1:5188'))
 const env=await admin(page)
 const click=name=>clickControl(page,name)
 await page.setViewportSize({width:390,height:900})
 await click('Dịch vụ')
 await click('Sửa Massage toàn thân')
 await page.getByLabel('Lợi ích',{exact:true}).fill('Thư giãn nhẹ')
 await page.getByLabel('Đối tượng phù hợp').fill('Khách mới')
 await page.getByLabel('Lưu ý trước khi đặt').fill('Đến sớm')
 await page.getByLabel('Thêm ảnh bổ sung').setInputFiles(['public/images/spa.webp','public/images/services.webp'])
 await expect(page.getByLabel('Gỡ ảnh bổ sung 2')).toBeEnabled()
 for(let i=1;i<=3;i++){
  await click('Thêm bước liệu trình')
  await page.getByLabel('Bước '+i,{exact:true}).fill('Mục '+i)
 }
 await click('Xóa bước 3')
 const langs=page.getByLabel('Ngôn ngữ nội dung')
 for(const lang of ['en','ko','zh-CN']){
 await langs.selectOption(lang)
 await page.getByLabel('Tên bản dịch').fill('Spa '+lang)
 await page.locator('.treat-step textarea').first().fill('First '+lang)
 }
 await langs.selectOption('vi')
 await click('Đưa bước 2 lên')
 const drag=async()=>{
 const handle=page.getByRole('button',{name:'Kéo bước 1'})
 const dest=page.locator('.treat-step').last()
 await handle.scrollIntoViewIfNeeded()
 const a=await handle.boundingBox(), b=await dest.boundingBox()
 await page.mouse.move(a.x+10,a.y+10)
 await page.mouse.down()
 await page.mouse.move(b.x+25,b.y+25,{steps:8})
 await page.mouse.up()
 }
 await drag()
 await expect(page.locator('.treat-step textarea').first()).toHaveValue('Mục 1')
 await drag()
 await page.getByLabel('Tại nhà',{exact:true}).nth(1).fill('649000')
 await page.locator('.treat-preview summary').click()
 await expect(page.locator('.service-details li').first()).toHaveText('Mục 2')
 await expect(page.locator('.service-details')).toContainText('Đến sớm')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
 if(process.env.SVC_SHOTS)await page.screenshot({path:'.tmp/treatment-admin.png'})
 await click('Lưu thay đổi')
 await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
 await click('Sao chép Massage toàn thân')
 await expect(page.getByLabel('Đang hoạt động')).not.toBeChecked()
 await expect(page.locator('.treat-step textarea')).toHaveCount(2)
 await click('Lưu thay đổi')
 await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
 const client=await context.newPage()
 await client.route('http://127.0.0.1:8788/**',async route=>{
 const r=route.request()
 const res=await worker.fetch(new Request(r.url(),{headers:r.headers(),method:r.method(),body:r.postData()||undefined}),env)
 await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())})
 })
 await client.goto('./')
 await expect(client.locator('.card-main')).toHaveCount(4)
 for(const lang of ['en','ko','zh-CN','vi']){
 await client.locator('.locale-picker select').selectOption(lang)
 await client.locator('.card-main').first().click()
 const detail=client.locator('.service-details')
 await expect(detail.locator('h3')).toHaveText(lang==='vi'?'Massage toàn thân':'Spa '+lang)
 await expect(detail.locator('li').last()).toHaveText(lang==='vi'?'Mục 1':'First '+lang)
 await expect(detail.locator('li').first()).toHaveText('Mục 2')
 await detail.locator('.treatment-options').first().locator('button').last().click()
 await detail.locator(':scope > .picture img').evaluate(i=>i.decode())
 await detail.locator('.treatment-options').last().locator('button').nth(1).click()
 await expect(detail.locator('dd').first()).toContainText('90')
 await expect(detail.locator('dd').last()).toContainText('649.000đ')
 for(const width of [320,390,1440]){
 await client.setViewportSize({width,height:900})
 expect(await detail.evaluate(d=>d.scrollWidth-d.clientWidth)).toBeLessThanOrEqual(1)
 if(lang==='vi'&&process.env.SVC_SHOTS)await client.screenshot({path:'.tmp/treatment-guest-'+width+'.png'})
 }
 if(lang==='vi'){
 await detail.locator('.detail-action button').click()
 await expect(client.getByRole('dialog')).toContainText('90 phút')
 }else await client.keyboard.press('Escape')
 }
 await client.close()
})
test('owner adds a home add-on through the standard service editor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await admin(page)
  await clickControl(page, 'Dịch vụ')
  await clickControl(page, 'Thêm dịch vụ')
  await page.getByLabel('Tên dịch vụ').fill('Nặn mụn')
  await expect(page.getByLabel('Tại nhà chỉ đặt kèm massage body')).toBeChecked()
  await page.getByLabel('Có thể đặt tại spa').uncheck()
  await expect(page.getByLabel('Tại nhà', { exact: true })).toHaveValue('')
  await page.getByLabel('Tại nhà', { exact: true }).fill('80000')
  await clickControl(page, 'Lưu thay đổi')
  await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thêm Nặn mụn' })).toHaveCount(0)
})

test('owner models profit in admin and retains local scenarios', async ({page}) => {
  await admin(page)
  await clickControl(page, 'Tính lãi gói dịch vụ')
  const tool = page.frameLocator('iframe[title="Tính lãi gói dịch vụ"]')
  await expect(tool.locator('#metrics')).toContainText('1.616.000đ')
  await tool.getByLabel('Chill SL sỉ').fill('1')
  await expect(tool.locator('#metrics')).toContainText('1.663.000đ')
  await tool.getByRole('button',{name:'+ Tạo gói'}).click()
  await tool.locator('[name=name]').fill('Gói thử')
  await tool.locator('[name=r]').fill('250')
  await tool.getByRole('button',{name:'Lưu thay đổi'}).click()
  await page.reload()
  await expect(tool.locator('#packs')).toContainText('Gói thử')
  await expect(tool.locator('#metrics')).toContainText('28.799.000đ')
})
