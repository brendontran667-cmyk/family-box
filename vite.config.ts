import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Keep assets beside index.html when hosted under a GitHub Pages project path.
  base: './',
  plugins: [react()],
})
