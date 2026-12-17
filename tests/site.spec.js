import { otp } from './otp.mjs'
import { test, expect } from '@playwright/test'

const button = (scope, name) => scope.getByRole('button', { name })
const snap = async (page, name) => {
  if (!process.env.SNAPSHOTS) return
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: '.tmp/' + name + '.png', animations: 'disabled' })
}
test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('logo, hero and service images load from the project directory', async ({ page }) => {
  const resources = [
    ['tn-logo.png', '.brand img'],
    ['images/highlands.jpg', '.hero', '::before'],
    ['images/services.webp', '.card .picture'],
  ]
  for (const [path, selector, pseudo] of resources) {
    const expected = new URL(path, page.url()).href
    const actual = await page
      .locator(selector)
      .first()
      .evaluate(
        (el, pseudo) =>
          el instanceof HTMLImageElement ? el.src : getComputedStyle(el, pseudo).backgroundImage,
        pseudo,
      )
    expect(actual).toContain(expected)
    await page.evaluate(async (url) => {
      const image = new Image()
      image.src = url
      await image.decode()
    }, expected)
  }
})

for (const width of [1440, 390]) {
  test('search, switch venues, book, reload, cancel at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1050 })
    const modal = page.getByRole('dialog')
    await snap(page, width)
    await button(page, /Dịch vụMassage|Dịch vụ Massage/)
      .first()
      .click()
    await button(modal, '90 phút').click()
    await button(modal, 'Áp dụng').click()
    await expect(button(page, /Chọn giờ hẹn/)).toContainText('640.000đ')
    await button(page, /Khu vực/).click()
    await expect(modal.locator('.choice')).toHaveCount(1)
    await expect(modal).toContainText('Bán kính phục vụ 5 km')
    await button(modal, 'Buôn Ma Thuột').click()
    await expect(button(page, /Khu vực/)).toHaveText('Khu vựcTP. Buôn Ma Thuột')
    await expect(page.locator('body')).not.toContainText('TP.HCM')
      if (!process.env.LIVE_CHECK) await page.route('https://tile.openstreetmap.org/**', r => r.fulfill({
        contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#aaa"/></svg>',
      }))
    await button(page, /Chọn giờ hẹn/).click()
    await button(modal, /Tại spa/).click()
    await expect(modal).toContainText('560.000đ')
    await modal.locator('.day-strip button').nth(2).click()
    await snap(page, width + '-results')
    if (width === 1440) await button(modal, /Tại nhà/).click()
    await button(modal, /Chọn lúc 18:00/).click()
    if (process.env.LIVE_CHECK) {
      await expect(modal.getByLabel('Email', { exact: true })).toBeVisible()
      return
    }
    await expect(modal).toContainText('Authenticator')
    if (!process.env.SUBMIT_TEST && new URL(page.url()).hostname !== '127.0.0.1') return
    await button(modal, /Tạo tài khoản/).click()
    await modal.locator('summary').click()
    const account = await modal.getByLabel(/Mã tài khoản/).inputValue()
    const key = await modal.locator('code').textContent()
    await modal.getByLabel('Mã OTP').fill(otp(key, Date.now()))
    await button(modal, 'Xác thực tài khoản').click()
    await expect(modal).toContainText(width === 1440 ? '640.000đ' : '560.000đ')
    await modal.getByLabel('Họ và tên').fill('Kiểm thử hệ thống · Không liên hệ')
    await modal.getByLabel('Số điện thoại').fill('0900000000')
    if (width === 1440) {
      await modal.getByLabel(/Địa chỉ tại/).fill('Đơn kiểm thử tự hủy')
      await expect(modal.locator('.leaflet-tile-loaded').first()).toBeVisible({ timeout: 15000 })
      await modal.locator('.map').click({ position: { x: 135, y: 95 } })
      await expect(modal).toContainText('Đã ghim')
      await expect(modal.locator('.location-marker')).toBeVisible()
      await modal.locator('.map').click({ position:{x:90,y:60} })
      await button(modal,'Bỏ ghim').click()
      await expect(modal.locator('.location-marker')).toHaveCount(0)
      await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:ok=>ok({coords:{latitude:12.68,longitude:108.04,accuracy:7}})}}))
      await button(modal,'Vị trí của tôi').click()
      await expect(modal).toContainText('GPS ± 7 m')
      await button(modal,'Bỏ ghim').click()
      await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(_,fail)=>fail()}}))
      await button(modal,'Vị trí của tôi').click()
      await expect(modal).toContainText('Không lấy được vị trí')
    } else await expect(modal.locator('.map')).toHaveCount(0)
    if (width === 1440) {
      await expect
        .poll(() =>
          page
            .locator('.leaflet-tile-loaded')
            .evaluateAll(
              (nodes) =>
                nodes.filter((n) => n.naturalWidth > 0 && getComputedStyle(n).opacity === '1')
                  .length,
            ),
        )
        .toBeGreaterThan(1)
      if (process.env.SNAPSHOTS) await page.locator('.map').screenshot({ path: '.tmp/map.png' })
    }
    if(width===1440){
      await page.context().setOffline(true)
      await expect(page.getByText(/Mất kết nối/)).toBeVisible()
      await expect(modal.locator('form.entry button.primary.full')).toBeDisabled()
      await page.context().setOffline(false)
      await expect(modal.locator('form.entry button.primary.full')).toBeEnabled()
      await expect(modal.getByLabel(/Địa chỉ tại/)).toHaveValue('Đơn kiểm thử tự hủy')
    }
    await snap(page, width + '-review')
    await modal.getByRole('checkbox', { name: /đồng ý/i }).check()
    await button(modal, 'Gửi yêu cầu đặt lịch').click()
    await expect(modal).toContainText('Đã nhận yêu cầu')
    await button(modal, 'Xem lịch hẹn của tôi').click()
    await expect(modal).toContainText('Buôn Ma Thuột, Đắk Lắk')
    await page.reload()
    await button(page, /^Lịch (hẹn )?của tôi$/).click()
    await expect(modal).toContainText('90 phút')
    await expect(modal).toContainText('Chờ duyệt')
    await button(modal, 'Hủy lịch').first().click()
    await button(modal, 'Xác nhận hủy').click()
    await expect(modal.locator('.order-state').first()).toContainText('Đã hủy')
    await button(modal, 'Đăng xuất').click()
    await button(page, /^Lịch (hẹn )?của tôi$/).click()
    await expect(modal).toContainText('Đăng nhập bằng OTP')
    if (!process.env.LIVE_CHECK) {
      await modal.getByLabel(/Mã tài khoản/).fill(account)
      await modal.getByLabel('Mã OTP').fill(otp(key, Date.now() + 30000))
      await button(modal, 'Đăng nhập').click()
      await expect(modal.locator('.order-state').first()).toContainText('Đã hủy')
    }
  })
}
test('favorites survive a reload, full menu rates open the correct service', async ({ page }) => {
  const modal = page.getByRole('dialog')
  await button(page, 'Yêu thích Massage chân').click()
  await page.reload()
  await button(page, 'Dịch vụ yêu thích').click()
  await expect(modal).toContainText('Massage chân')
  await button(modal, /90 phút/).click()
  await expect(modal).toContainText('490.000đ')
  await button(modal, 'Đóng').click()
  await page.getByText('Tất cả', {exact:true}).click()
  await expect(page.getByText('Massage đá nóng',{exact:true}).first()).toBeVisible()
})
test('empty slot offers alternatives and the time selection can be cleared', async ({ page }) => {
  const modal = page.getByRole('dialog')
  await page.clock.setFixedTime(new Date('2026-12-15T21:00:00+07:00'))
  await page.reload()
  await button(page, /Ngày hẹn/).click()
  await modal.locator('.day-strip button').first().click()
  await button(modal, 'Áp dụng').click()
  await button(page, /Chọn giờ hẹn/).click()
  await expect(modal).toContainText('Chưa có lịch phù hợp')
  await button(modal, /Xem lịch/).click()
  await expect(modal.locator('.day-strip [aria-pressed=true]')).toContainText('16')
  await expect(button(modal, /lúc /).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, /Ngày hẹn/).click()
  await button(modal, 'Ngày gần nhất').click()
  await expect(button(page, /Ngày hẹn/)).toContainText('Ngày gần nhất')
})
test('offers the same appointment at the spa when travel time rules out a home visit', async ({
  page,
}) => {
  const modal = page.getByRole('dialog')
  await page.clock.setFixedTime(new Date('2026-12-15T07:30:00+07:00'))
  await page.reload()
  await button(page, /Chọn giờ hẹn/).click()
  await expect(button(modal, /lúc /).first()).toBeVisible()
  await expect(button(modal, /lúc 08:00/)).toHaveCount(0)
  await button(modal, /Tại spa/).click()
  await button(modal, /lúc 08:00/).click()
  await expect(modal).toContainText('Đăng nhập bằng OTP')
  await expect(modal).toContainText('420.000đ')
})
test('no horizontal overflow from narrow phone to desktop', async ({ page }) => {
  for (const width of [320, 375, 430, 550, 760, 768, 820, 961, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await snap(page, width)
  }
})
