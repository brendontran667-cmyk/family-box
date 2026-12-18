import { readFile, writeFile } from 'node:fs/promises'
import { assets } from '../pwa/assets.mjs'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
export async function bundleAdmin(team = false) {
  const result = await build({
    loader: { '.css': 'empty', '.html': 'text' },
    entryPoints: [team === 'partner' ? 'backend/partner-app.jsx' : team ? 'backend/team.jsx' : 'backend/panel.jsx'],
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
async function apiBundle(outfile, platform) {
  await build({
    entryPoints: ['backend/worker.js'],
    bundle: true,
    platform,
    format: 'esm',
    target: 'node22',
    outfile,
    define: {
      __PWA__: JSON.stringify(
        Object.fromEntries([
          ...Object.entries(assets(true)).map(([name, data]) => [
            '/' + name,
            data.toString('base64'),
          ]),
          ...Object.entries(assets('team')).map(([name, data]) => [
            '/ktv/' + name,
            data.toString('base64'),
          ]),
        ]),
      ),
      __MAP_CSS__: JSON.stringify(
        (await readFile('node_modules/leaflet/dist/leaflet.css', 'utf8')) +
          '.trip-map{height:300px}',
      ),
      __PARTNER__: JSON.stringify(await bundleAdmin('partner')),
      __PARTNER_CSS__: JSON.stringify(await readFile('backend/partner.css','utf8')),
      __TEAM__: JSON.stringify(await bundleAdmin(true)),
      __TEAM_CSS__: JSON.stringify(await readFile('backend/team.css', 'utf8')),
      __PANEL__: JSON.stringify(await bundleAdmin()),
      __TREATMENT_CSS__: JSON.stringify(await readFile('src/service-details.css','utf8')),
      __MAIL_CSS__: JSON.stringify(await readFile('src/email.css', 'utf8')),
    },
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const target = process.argv[2]
  if (target === 'firebase') {
    const webConfig = process.env.TN_FIREBASE_WEB || '{}'
    let parsed
    try {
      parsed = JSON.parse(webConfig)
    } catch {
      parsed = {}
      const allowed = new Set([
        'apiKey',
        'authDomain',
        'databaseURL',
        'projectId',
        'storageBucket',
        'messagingSenderId',
        'appId',
        'measurementId',
      ])
      const fields = /["']?([A-Za-z][A-Za-z0-9]*)["']?\s*:\s*(["'])(.*?)\2/g
      for (const match of webConfig.matchAll(fields))
        if (allowed.has(match[1])) parsed[match[1]] = match[3]
    }
    if (
      process.env.CI &&
      (parsed.projectId !== 'tn-spa-bmt-667' || !parsed.apiKey || !parsed.messagingSenderId)
    )
      throw new Error('TN_FIREBASE_WEB must contain the Firebase web config for tn-spa-bmt-667')
    await writeFile(
      'functions/firebase-config.js',
      'export const FIREBASE_WEB = ' + JSON.stringify(JSON.stringify(parsed)) + '\n',
    )
    await apiBundle('functions/worker.bundle.js', 'node')
  } else {
    await apiBundle('.tmp/familybox-api/worker/index.js', 'browser')
  }
}
