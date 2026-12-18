import { readFileSync } from 'node:fs'
export function assets(admin = false) {
  const team = admin === 'team'
  const prefix = team ? '' : admin ? 'admin-' : ''
  const name = team ? 'TN Spa · Kỹ thuật viên' : admin ? 'TN Spa · Quản trị' : 'TN Spa & Beauty'
  const sizes = [180, 192, 512]
  const files = {}
  const icons = sizes.map((n) => {
    const src = prefix + 'lotus-' + n + '.png'
    files[src] = readFileSync(new URL((team ? '../public/portal-icons/team-' : admin ? '../public/portal-icons/admin-' : './icons/') + n + '.png', import.meta.url))
    return { src, sizes: n + 'x' + n, type: 'image/png', purpose: 'any maskable' }
  })
  const start = team ? './' : admin ? './admin' : './'
  files[prefix + 'app.webmanifest'] = Buffer.from(
    JSON.stringify({
      id: start,
      name,
      short_name: team ? 'TN KTV' : admin ? 'TN Quản trị' : 'TN Spa',
      lang: 'vi',
      scope: './',
      start_url: start,
      display: 'standalone',
      background_color: '#fffaf1',
      theme_color: '#193c29',
      icons,
    }),
  )
  files[prefix + 'sw.js'] = readFileSync(new URL('./sw.js', import.meta.url))
  return files
}
