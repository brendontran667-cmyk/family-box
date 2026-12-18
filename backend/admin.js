import { portalStyle } from './portal-style.js'
import { style } from './panel-style.js'
export function adminPage(allowed, script, brand, view, firebase, team = false) {
  const nonce = crypto.randomUUID()
  const label = brand.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const partner = team === 'partner'
  const app=partner?'partner':team?'team':'admin'
  const styles = partner ? (typeof __PARTNER_CSS__ !== 'undefined' ? __MAIL_CSS__ + __PARTNER_CSS__ : '') : team
    ? typeof __TEAM_CSS__ !== 'undefined'
      ? __TEAM_CSS__ + __MAIL_CSS__
      : ''
    : style
  const mapStyle = typeof __MAP_CSS__ === 'undefined' ? '' : __MAP_CSS__
  const js = script ?? (typeof __PANEL__ !== 'undefined' ? __PANEL__ : '')
  return new Response(
    `<!doctype html><html lang="vi"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/install/${app}/192.png?role=1"><link rel="manifest" href="/install/${app}/app.webmanifest"><link rel="apple-touch-icon" href="/install/${app}/180.png?role=1"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${partner ? 'Đối tác' : team ? 'TN KTV' : 'TN Quản trị'}"><meta name="theme-color" content="#193c29"><title>${label} · ${partner ? 'Đối tác' : team ? 'Kỹ thuật viên' : 'Quản trị'}</title>
 <style nonce="${nonce}">${styles}${mapStyle}${portalStyle}</style></head><body data-portal="${app}"><div id="root"${firebase ? ' data-config="' + encodeURIComponent(JSON.stringify(firebase)) + '" data-brand="' + encodeURIComponent(brand) + '"' : ''}>${
   allowed
     ? team
       ? '<p>Đang mở ca làm…</p>'
       : '<p>Đang mở trang quản trị…</p>'
     : '<section class="login"><img src="/tn-logo.png" width="48" alt=""><b>' +
       label +
       '</b><h1>Quản trị kinh doanh</h1><p>Trang đăng nhập email hiện chưa sẵn sàng. Hãy tải lại trang hoặc liên hệ quản trị viên.</p></section>'
 }</div>
 ${allowed ? '<script nonce="' + nonce + '">' + js.replaceAll('</script', '<\\/script') + '</script>' : ''}</body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': `default-src 'none'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; frame-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com; font-src 'self'; img-src https://tile.openstreetmap.org 'self' data: blob: https://tn-spa-bmt-667.web.app; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; style-src-attr 'unsafe-inline'; base-uri 'none'; form-action 'none'`,
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
      },
    },
  )
}
