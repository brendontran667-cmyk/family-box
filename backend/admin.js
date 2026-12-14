import { services } from '../src/booking.ts'

// The HTML contains no customer data. Fetch it in the owner's signed-in, same-origin session.
function panel(names) {
  const list = document.querySelector('main')
  const note = document.querySelector('[role=status]')
  function el(parent, tag, value) {
    const n = document.createElement(tag)
    if (value != null) n.textContent = value
    parent.append(n)
    return n
  }
  async function api(path, body) {
    const response = await fetch(
      '/ops' + path,
      body
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }
        : {},
    )
    const data = await response.json()
    if (!response.ok) throw new Error(data.error)
    return data
  }
  async function load() {
    note.textContent = 'Đang tải lịch…'
    try {
      const orders = await api('')
      list.replaceChildren()
      note.textContent = orders.length
        ? 'Lịch sắp tới · ' + orders.length + ' đơn'
        : 'Chưa có lịch sắp tới.'
      for (const b of orders) {
        const card = el(list, 'article')
        el(
          card,
          'small',
          (b.status === 'pending' ? 'CHỜ DUYỆT' : 'ĐÃ XÁC NHẬN') +
            ' · ' +
            b.id.slice(0, 8).toUpperCase(),
        )
        el(card, 'h2', b.hour + ' · ' + b.day.split('-').reverse().join('/') + ' · ' + b.area)
        el(
          card,
          'p',
          names[b.service] +
            ' · ' +
            b.duration +
            ' phút · ' +
            b.price.toLocaleString('vi-VN') +
            'đ',
        )
        el(card, 'b', b.name + ' · ')
        el(card, 'a', b.phone).href = 'tel:' + b.phone
        el(
          card,
          'p',
          b.mode === 'home'
            ? 'Tại nhà · ' + b.address
            : 'Tại spa · ' + (b.venue || 'Cần chọn cơ sở'),
        )
        if (b.lat != null) {
          const map = el(card, 'a', 'Xem ghim trên OpenStreetMap')
          map.href =
            'https://www.openstreetmap.org/?mlat=' +
            b.lat +
            '&mlon=' +
            b.lng +
            '#map=18/' +
            b.lat +
            '/' +
            b.lng
          map.target = '_blank'
          map.rel = 'noreferrer'
        }
        if (b.status === 'confirmed') {
          el(card, 'p', 'Kỹ thuật viên · ' + b.technician)
          continue
        }
        const form = el(card, 'form')
        function entry(label, min) {
          const input = el(el(form, 'label', label), 'input')
          input.required = true
          input.minLength = min
          input.maxLength = min === 2 ? 90 : 200
          return input
        }
        const person = entry('Kỹ thuật viên', 2)
        const venue = b.mode === 'spa' ? entry('Tên và địa chỉ spa', 8) : null
        const error = el(form, 'p')
        error.role = 'alert'
        const yes = el(form, 'button', 'Duyệt lịch')
        const no = el(form, 'button', 'Từ chối')
        no.type = 'button'
        async function decide(status) {
          if (
            !confirm(
              status === 'confirmed'
                ? 'Đã liên hệ khách và kiểm tra ca làm?'
                : 'Từ chối yêu cầu này?',
            )
          )
            return
          yes.disabled = no.disabled = true
          try {
            await api('/' + b.id, { status, technician: person.value, venue: venue?.value })
            await load()
          } catch (e) {
            error.textContent = e.message
            yes.disabled = no.disabled = false
          }
        }
        form.onsubmit = (e) => {
          e.preventDefault()
          decide('confirmed')
        }
        no.onclick = () => decide('declined')
      }
    } catch (e) {
      note.textContent = e.message
    }
  }
  document.querySelector('#refresh').onclick = load
  load()
}
export function adminPage(allowed) {
  const nonce = crypto.randomUUID()
  return new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>FamilyBox · Duyệt lịch</title>
  <style nonce="${nonce}">
  body{max-width:700px;margin:32px auto;padding:0 20px;background:#f6f6ef;color:#164534;font:16px/1.5 system-ui;overflow-wrap:anywhere}
  article{background:white;border:1px solid #dee6df;padding:22px;margin:16px 0;border-radius:18px}
  h2{font-size:20px;margin:8px 0}a{color:#12634e}label{display:block;margin:14px 0 4px}
  input{display:block;box-sizing:border-box;width:100%;padding:10px;margin-top:4px;border:1px solid #859c92;border-radius:8px;font:inherit}
  button{background:#174c3a;color:white;font:inherit;border:0;border-radius:25px;padding:10px 16px;margin-right:8px;cursor:pointer}
  button[type=button]{background:#8c4039}[role=alert]{color:#ac3524}small{font-weight:700}
  </style><body><b>FamilyBox</b><h1>Điều phối lịch hẹn</h1>
  ${
    allowed
      ? `<p>Gọi xác minh số điện thoại, địa chỉ và ca làm trước khi duyệt. Nhập nhất quán tên kỹ thuật viên và địa chỉ tiệm để kiểm tra trùng lịch.</p>
  <button id="refresh">Tải lại</button> <a href="/signout-with-chatgpt?return_to=%2Fadmin" target="_top">Đăng xuất</a>
  <p role="status"></p><main></main>
  <script nonce="${nonce}">(${panel.toString()})(${JSON.stringify(services.map((s) => s.name))})</script>`
      : '<p>Chỉ tài khoản sở hữu FamilyBox được duyệt lịch.</p><a href="/signin-with-chatgpt?return_to=%2Fadmin" target="_top">Đăng nhập bằng ChatGPT</a>'
  }
  </body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': `default-src 'none'; frame-ancestors 'none'; connect-src 'self'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`,
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'DENY',
      },
    },
  )
}
