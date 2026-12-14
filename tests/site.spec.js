import { test, expect } from '@playwright/test'

const button = (scope, name) => scope.getByRole('button', { name })
const snap = async (page, name) => {
  if (!process.env.SNAPSHOTS) return
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: '.tmp/' + name + '.png', animations: 'disabled' })
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-15T07:00:00+07:00'))
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('logo, hero and service images load from the project directory', async ({ page }) => {
  const resources = [
    ['lotus.svg', '.brand img'],
    ['images/spa.webp', '.hero', '::before'],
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
    await expect(button(page, /Tìm lịch trống/)).toContainText('640.000đ')
    await button(page, /Khu vực/).click()
    await button(modal, 'Quận 3').click()
    await expect(button(page, /Khu vực/)).toContainText('Quận 3')
    await button(page, /Tìm lịch trống/).click()
    await button(modal, /Tại spa/).click()
    await expect(modal).toContainText('Mộc Spa')
    await expect(modal).toContainText('560.000đ')
    await expect(modal.getByLabel('Ngày hẹn')).toHaveValue('2026-12-15')
    await snap(page, width + '-results')
    if (width === 1440) await button(modal, /Tại nhà/).click()
    await button(modal, /lúc /).first().click()
    await expect(modal).toContainText(width === 1440 ? '640.000đ' : '560.000đ')
    await snap(page, width + '-review')
    await button(modal, 'Xác nhận đặt thử').click()
    await button(modal, 'Xem lịch hẹn của tôi').click()
    await expect(modal).toContainText('Quận 3')
    await page.reload()
    await button(page, 'Lịch hẹn của tôi').click()
    await expect(modal).toContainText('90 phút')
    await button(modal, 'Hủy lịch').click()
    await button(modal, 'Xác nhận hủy').click()
    await expect(modal).toContainText('Chưa có lịch hẹn')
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
  await button(page, 'Xem tất cả').click()
  await expect(modal).toContainText('Massage đá nóng')
})
test('empty slot offers alternatives and the time selection can be cleared', async ({ page }) => {
  const modal = page.getByRole('dialog')
  await page.clock.setFixedTime(new Date('2026-12-15T21:00:00+07:00'))
  await button(page, /Thời gian/).click()
  await modal.getByLabel('Ngày hẹn').selectOption('2026-12-15')
  await modal.getByLabel('Giờ bắt đầu').selectOption('08:00')
  await button(modal, 'Áp dụng').click()
  await button(page, /Tìm lịch trống/).click()
  await expect(modal).toContainText('Chưa có lịch phù hợp')
  await button(modal, /Xem lịch/).click()
  await expect(modal.getByLabel('Ngày hẹn')).toHaveValue('2026-12-16')
  await expect(button(modal, /lúc /).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, /Thời gian/).click()
  await button(modal, 'Sớm nhất có thể').click()
  await expect(button(page, /Thời gian/)).toContainText('Sớm nhất có thể')
})
test('offers the same appointment at the spa when travel time rules out a home visit', async ({
  page,
}) => {
  const modal = page.getByRole('dialog')
  await page.clock.setFixedTime(new Date('2026-12-15T07:30:00+07:00'))
  await button(page, /Thời gian/).click()
  await modal.getByLabel('Giờ bắt đầu').selectOption('08:00')
  await button(modal, 'Áp dụng').click()
  await button(page, /Tìm lịch trống/).click()
  await expect(modal).toContainText('An Nhiên Spa còn lịch lúc 08:00 với giá 420.000đ')
  await button(modal, 'Chuyển sang tại spa').click()
  await button(modal, /lúc 08:00/).click()
  await expect(modal).toContainText('An Nhiên Spa')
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
