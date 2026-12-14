import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:5173',
    channel: process.env.CHROME_CHANNEL || 'chrome',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  },
})
