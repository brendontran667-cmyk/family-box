import { test, expect } from '@playwright/test'
import { settings, publicConfig } from '../backend/business.js'
import { database } from './db.mjs'

for (const width of [320, 390, 768, 1440])
  test('Highlands homepage, real controls and four languages at ' + width, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      isMobile: width < 760,
      hasTouch: width < 760,
      permissions: ['geolocation'],
      geolocation: { latitude: 12.67, longitude: 108.05 },
    })
    const c = publicConfig(await settings(database()))
    c.services.forEach((s) => (s.featured = true))
    c.brand = 'TN Spa & Beauty'
    c.managedStaff = true
    c.firebase = {
      apiKey: 'local-test-key',
      projectId: 'tn-spa-bmt-667',
      appId: 'test',
      authDomain: 'tn-spa-bmt-667.firebaseapp.com',
    }
    c.spas = [
      {
        id: 0,
        lat: 12.68,
        lng: 108.05,
        name: 'Spa test',
        address: 'Test',
        area: c.areas[0].id,
        services: [0],
        open: '08:00',
        close: '20:00',
      },
    ]
    await page.route('**/catalog', (r) => r.fulfill({ json: c }))
    await page.route('**/catalog?showcase=1', (r) =>
      r.fulfill({
        json: {
          offers: [{ code: 'SAMPLE', type: 'percent', value: 8 }],
          ratings: { 0: { total: 9, count: 2 } },
          reviews: [{ stars: 5, text: 'Test review' }],
        },
      }),
    )
    await page.route('**/availability', (r) =>
      r.fulfill({
        json: {
          version: c.version,
          slots: [
            {
              hour: '15:00',
              options: [{ techId: 1, name: 'Test therapist', spaId: null, count: 1, rating: 5 }],
            },
          ],
        },
      }),
    )
    await page.goto('./')
    await expect(page.locator('h1')).toContainText('Chạm vào')
    await expect(page.locator('.expert')).toContainText('15:00')
    await expect(page.locator('.ticket')).toContainText('SAMPLE')
    await expect(page.locator('blockquote')).toContainText('Test review')
    await page.getByText('Xem khoảng cách', { exact: true }).click()
    await expect(page.locator('.venue-card')).toContainText('1.1 km')
    await expect(page.locator('.venue-card')).toContainText('4.5/5')
    for (const lang of ['en', 'ko', 'zh-CN', 'vi']) {
      await page.locator('.locale-picker select').selectOption(lang)
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
    await page.locator('.expert').click()
    await expect(page.getByRole('dialog')).toContainText('Test therapist')
    await page.keyboard.press('Escape')
    await page.locator('.featured-head button').click()
    await expect(page.getByRole('searchbox')).toBeVisible()
    await page.locator('.begin').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.context().close()
  })
