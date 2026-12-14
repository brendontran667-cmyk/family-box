import { test, expect } from '@playwright/test'
import { adminPage } from '../backend/admin.js'

test('owner can review, approve a spa request and see its assigned technician', async ({
  page,
}) => {
  const url = 'https://operator.example.test'
  const request = {
    id: 'b6fadfb1-4fcc-49c7-b0b6-f95eb86a5421',
    name: 'Khách thử',
    phone: '0900000000',
    status: 'pending',
    mode: 'spa',
    area: 'Quận 3',
    hour: '12:00',
    day: '2026-12-18',
    service: 1,
    duration: 60,
    price: 460000,
  }
  await page.route(url + '/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/admin') {
      const html = adminPage(true)
      return route.fulfill({ headers: Object.fromEntries(html.headers), body: await html.text() })
    }
    if (path === '/ops') return route.fulfill({ json: [request] })
    if (path === '/ops/' + request.id) {
      Object.assign(request, route.request().postDataJSON())
      return route.fulfill({ json: { id: request.id } })
    }
    return route.abort()
  })
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto(url + '/admin')
  await expect(page.getByText('Khách thử', { exact: false })).toBeVisible()
  await page.getByLabel('Kỹ thuật viên').fill('Kỹ thuật viên thử')
  await page.getByLabel('Tên và địa chỉ spa').fill('Tiệm thử, Quận 3')
  await page.getByRole('button', { name: 'Duyệt lịch' }).click()
  await expect(page.getByText(/ĐÃ XÁC NHẬN/)).toBeVisible()
  await expect(page.getByText('Kỹ thuật viên · Kỹ thuật viên thử')).toBeVisible()
})
