import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  expect: { timeout: 10000 },
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:5188',
    channel: process.env.CHROME_CHANNEL || 'chrome',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  },
})
