import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { assets } from './pwa/assets.mjs'
const files = { ...assets(), ...assets(true) }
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
            file.endsWith('.png')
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
