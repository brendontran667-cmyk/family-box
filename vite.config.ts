import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { assets } from './pwa/assets.mjs'
const files = { ...assets(), ...assets(true) }
// Stable same-origin font URLs for server-rendered staff portals.
for (const subset of ['vietnamese', 'latin']) {
  for (const weight of [400, 600]) {
    const face = 'be-vietnam-pro-' + subset + '-' + weight + '-normal.woff2'
    files['fonts/' + face] = readFileSync('node_modules/@fontsource/be-vietnam-pro/files/' + face)
  }
  const face = 'lora-' + subset + '-wght-normal.woff2'
  files['fonts/' + face] = readFileSync('node_modules/@fontsource-variable/lora/files/' + face)
}
export default defineConfig({
  // Keep assets relative so previews and the hosted app work at any base path.
  base: './',
  plugins: [
    react(),
    {
      name: 'tn-spa-install',
      generateBundle() {
        for (const [fileName, source] of Object.entries(files))
          this.emitFile({ type: 'asset', fileName, source })
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const file = req.url?.split('?')[0].slice(1)
          if (!file || !Object.hasOwn(files, file)) return next()
          res.setHeader(
            'Content-Type',
            file.endsWith('.woff2')
              ? 'font/woff2'
              : file.endsWith('.png')
                ? 'image/png'
                : file.endsWith('.js')
                  ? 'application/javascript'
                  : 'application/manifest+json',
          )
          res.end(files[file])
        })
      },
    },
  ],
})
