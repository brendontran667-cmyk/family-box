import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { portalStyle } from '../backend/portal-style.js'
import { settings, publicConfig } from '../backend/business.js'
import { tnServices } from '../backend/tn-catalog.js'
import { serviceRuleDefaults } from '../src/service-rules.ts'
import { database } from './db.mjs'

test('owner account controls create, edit and delete on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client'
        import { AccountPanel } from './backend/account-panel.jsx'
        let users = []
        async function api(path, body) {
          if (!body) return { users, nextPageToken: null }
          if (body.action === 'create') users.push({ ...body, uid: 'test-user', verified: true })
          if (body.action === 'update') users = users.map(u => u.uid === body.uid ? { ...u, ...body } : u)
          if (body.action === 'delete') users = users.filter(u => u.uid !== body.uid)
          return { ok: true }
        }
        createRoot(document.getElementById('root')).render(<AccountPanel api={api}
          c={{ staff: [{ id: 0, name: 'KTV A', active: true }], spas: [] }} changed={() => {}} />)
      `,
      resolveDir: process.cwd(), loader: 'jsx',
    },
    bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  })
  await page.setContent('<style>' + portalStyle + '</style><body data-portal="admin"><main id="root"></main></body>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.getByRole('button', { name: 'Thêm tài khoản' }).click()
  await page.getByLabel('Email', { exact: true }).fill('tech@example.test')
  await page.getByLabel('Họ tên').fill('KTV A')
  await page.getByLabel('Mật khẩu ban đầu').fill('temporary-pass-123')
  await page.getByLabel('Vai trò').selectOption('technician')
  await page.getByLabel('Hồ sơ KTV').selectOption('0')
  await page.getByRole('button', { name: 'Lưu tài khoản' }).click()
  await expect(page.getByText('tech@example.test · Kỹ thuật viên')).toBeVisible()
  await page.getByRole('button', { name: 'Sửa', exact: true }).click()
  await page.getByLabel('Họ tên').fill('KTV B')
  await page.getByRole('button', { name: 'Lưu tài khoản' }).click()
  await expect(page.getByRole('heading', { name: 'KTV B' })).toBeVisible()
  page.on('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(page.getByText('Đã xóa tài khoản.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('home add-ons are explained and excluded from primary booking, with reduced motion', async ({ page }) => {
  const c = await settings(database())
  c.services.push(...tnServices(4))
  for (const s of c.services) Object.assign(s, serviceRuleDefaults(s))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/catalog', r => r.fulfill({ json: publicConfig(c) }))
  await page.route('**/catalog?showcase=1', r => r.fulfill({ json: { offers: [], ratings: {}, reviews: [] } }))
  await page.goto('./')
  await page.locator('.home-addons summary').click()
  await expect(page.locator('.home-addons')).toContainText('Cắt tóc Nam')
  await page.locator('.begin').click()
  await expect(page.locator('.booking-options')).not.toContainText('Cắt tóc Nam')
  expect(await page.locator('.home-cover .intro h1').evaluate(el => getComputedStyle(el).animationName)).toBe('none')
})
