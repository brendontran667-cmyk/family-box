import { deflateSync, crc32 } from 'node:zlib'
import { readFileSync } from 'node:fs'
const int = (n) => {
  const v = Buffer.alloc(4)
  v.writeUInt32BE(n)
  return v
}
function chunk(type, data) {
  const block = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([int(data.length), block, int(crc32(block))])
}
// Render a centered lotus inside the maskable icon safe area at build time.
function icon(size, admin) {
  const raw = Buffer.alloc((size * 3 + 1) * size)
  const base = admin === 'team' ? [44, 64, 93] : admin ? [20, 75, 64] : [148, 62, 41],
    cream = [255, 241, 216],
    gold = [244, 187, 116]
  const petals = [-1.19, -0.61, 0, 0.61, 1.19].map((a) => [
    Math.cos(a),
    Math.sin(a),
    0.415 - 0.084 * Math.abs(a),
  ])
  function color(x, y) {
    if (x * x + (y + 0.59) ** 2 < 0.068 ** 2) return gold
    const r = Math.hypot(x, y)
    if (r > 0.716 && r < 0.733) return gold
    if (Math.abs(x) < 0.39 && Math.abs(y - (0.45 - 0.54 * x * x)) < 0.027) return gold
    for (const [c, s, len] of petals) {
      const u = (0.345 - y) * c + x * s,
        v = (0.345 - y) * s - x * c
      if (
        u > 0.045 &&
        u < len * 2 &&
        Math.abs(v) <
          Math.min(u * 0.225, 0.154 * Math.sin((Math.PI * (u - 0.045)) / (len * 2 - 0.045)))
      )
        return cream
    }
    return base
  }
  let offset = 0
  for (let y = 0; y < size; y++) {
    offset++
    for (let x = 0; x < size; x++) {
      const values = [0, 0, 0]
      for (const dx of [0.25, 0.75])
        for (const dy of [0.25, 0.75]) {
          const pixel = color((2 * (x + dx)) / size - 1, (2 * (y + dy)) / size - 1)
          for (let i = 0; i < 3; i++) values[i] += pixel[i]
        }
      for (const v of values) raw[offset++] = Math.round(v / 4)
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([int(size), int(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
export function assets(admin = false) {
  const team = admin === 'team'
  const prefix = team ? '' : admin ? 'admin-' : ''
  const name = team ? 'TN Spa · Kỹ thuật viên' : admin ? 'TN Spa · Quản trị' : 'TN Spa & Beauty'
  const sizes = [180, 192, 512]
  const files = {}
  const icons = sizes.map((n) => {
    const src = prefix + 'lotus-' + n + '.png'
    files[src] = icon(n, admin)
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
      background_color: '#fff4e9',
      theme_color: team ? '#2c405d' : admin ? '#144b40' : '#944029',
      icons,
    }),
  )
  files[prefix + 'sw.js'] = readFileSync(new URL('./sw.js', import.meta.url))
  return files
}
