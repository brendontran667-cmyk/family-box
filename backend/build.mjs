import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
export async function bundleAdmin() {
  const result = await build({
    entryPoints: ['backend/panel.jsx'],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: true,
    charset: 'utf8',
    jsx: 'automatic',
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  return result.outputFiles[0].text
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await build({
    entryPoints: ['backend/worker.js'],
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: 'es2022',
    outfile: '.tmp/familybox-api/worker/index.js',
    define: {
      __PANEL__: JSON.stringify(await bundleAdmin()),
      __MAIL_CSS__: JSON.stringify(await readFile('src/email.css', 'utf8')),
    },
  })
}
