import { style } from './panel-style.js'
export function adminPage(allowed, script, brand, view, firebase) {
  const nonce = crypto.randomUUID()
  const label = brand.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const back = encodeURIComponent(
    '/admin' + (['appearance', 'staff', 'services', 'spas'].includes(view) ? '?view=' + view : ''),
  )
  const js = script ?? (typeof __PANEL__ !== 'undefined' ? __PANEL__ : '')
  return new Response(
    `<!doctype html><html lang="vi"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1"><link rel="manifest" href="/admin-app.webmanifest"><link rel="apple-touch-icon" href="/admin-lotus-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="TN Quản trị"><meta name="theme-color" content="#144b40"><title>${label} · Quản trị</title>
 <style nonce="${nonce}">${style}</style></head><body><div id="root"${firebase ? ' data-config="' + encodeURIComponent(JSON.stringify(firebase)) + '" data-brand="' + encodeURIComponent(brand) + '"' : ''}>${
   allowed
     ? '<p>Đang mở trang quản trị…</p>'
     : '<section class="login"><b>' +
       label +
       '</b><h1>Quản trị kinh doanh</h1><p>Chỉ dành cho chủ sở hữu.</p><a class="button" href="/signin-with-chatgpt?return_to=' +
       back +
       '" target="_top">Đăng nhập bằng ChatGPT</a></section>'
 }</div>
 ${allowed ? '<script nonce="' + nonce + '">' + js.replaceAll('</script', '<\\/script') + '</script>' : ''}</body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': `default-src 'none'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; img-src 'self' data: blob: https://brendontran667-cmyk.github.io; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`,
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
      },
    },
  )
}
