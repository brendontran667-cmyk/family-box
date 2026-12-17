import { useState, useEffect } from 'react'
import { money } from '../src/booking.ts'
import { localDay, readiness, mismatch } from './daily.js'
import { workbook } from './workbook.js'
const labels = {
  count: 'Số phiếu',
  cash: 'Thực thu',
  prepaid: 'Gói và thẻ',
  tips: 'Tip đã tính trong thu',
  tech: 'KTV gồm tip',
  spa: 'Tiệm',
  platform: 'Nền tảng',
}
const actual = (r) => r.amount + r.tip - (r.prepaid ?? 0)
function download(day, data) {
  const lines = [
    [
      'Ngày thu',
      day,
      'Lần chốt',
      data.closed?.hash === data.hash ? data.closed.revision : 'Chưa chốt',
    ],
    ...Object.entries(labels).map(([k, v]) => [v, data.summary[k]]),
    [
      'Mã lịch',
      'Dịch vụ',
      'Tiệm',
      'KTV chính',
      'Giá',
      'Tip',
      'Trả trước',
      'Thực thu',
      'KTV',
      'Tiệm',
      'Nền tảng',
      'Kiểm tra',
    ],
    ...data.rows.map((r) => [
      r.booking,
      r.service,
      r.venue,
      r.tech,
      r.amount,
      r.tip,
      r.prepaid ?? 0,
      actual(r),
      r.tech_amount,
      r.spa_amount,
      r.platform,
      mismatch(r) ? 'Lệch' : 'Khớp',
    ]),
    [],
    ['Công nợ hiện tại · mọi ngày', 'Người nhận', 'Còn trả', 'Đến hạn'],
    ...data.debts.map((d) => [d.party, d.name, d.balance, d.due]),
  ]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([workbook(lines)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
  a.download = 'TN-doi-soat-' + day + '.xlsx'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Backup() {
  const key = 'tn:checked-backups:v1'
  const [history, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || []
    } catch {
      return []
    }
  })
  const [msg, note] = useState('')
  async function verify(e) {
    e.preventDefault()
    try {
      const fields = new FormData(e.currentTarget)
      const file = fields.get('file'),
        info = JSON.parse(await fields.get('check').text())
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
      )
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('')
      if (
        hash !== info.sha256 ||
        info.project !== 'tn-spa-bmt-667' ||
        !Number.isSafeInteger(info.at) ||
        info.at > Date.now() ||
        info.at <= 0
      )
        throw Error()
      const next = [
        { at: info.at, hash, verified: Date.now() },
        ...history.filter((x) => x.hash !== hash),
      ]
        .sort((a, b) => b.at - a.at)
        .slice(0, 12)
      localStorage.setItem(key, JSON.stringify(next))
      set(next)
      note('Tệp khớp mã SHA-256. Đã ghi nhận trên trình duyệt này.')
    } catch {
      note('Không thể xác minh. Kiểm tra tệp, mã đối chiếu và quyền lưu trên máy.')
    }
  }
  return (
    <article>
      <h2>Sao lưu thủ công</h2>
      <p className="note">
        {!history.length || Date.now() - history[0].at > 604800000
          ? 'Chưa xác minh bản sao mới trong 7 ngày. Hãy sao lưu.'
          : 'Đã có bản sao trong 7 ngày gần đây.'}
      </p>
      <details>
        <summary>Kiểm tra tệp và lịch sử trên máy này</summary>
        <p>
          Dùng lệnh export của scripts/firestore-backup.mjs. Chọn tệp mã hóa và tệp .check.json đi
          kèm. Kiểm tra tại máy, không tải dữ liệu lên. Dùng lệnh verify để kiểm tra mật khẩu và nội
          dung.
        </p>
        <form onSubmit={verify}>
          <label>
            Bản sao mã hóa
            <input required type="file" name="file" />
          </label>
          <label>
            Mã đối chiếu
            <input required type="file" name="check" accept=".json" />
          </label>
          <button>Kiểm tra tệp</button>
        </form>
        <p role="status">{msg}</p>
        {history.map((h) => (
          <p key={h.hash}>
            {localDay(h.at)} · {h.hash.slice(0, 12)} · kiểm tra {localDay(h.verified)}
          </p>
        ))}
      </details>
    </article>
  )
}
export function Daily({ api, c, rows, open, navigate, online, records }) {
  const today = localDay(Date.now())
  const [day, date] = useState(today),
    [data, set] = useState(),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [version, refresh] = useState(0),
    [print, pick] = useState()
  const path = 'daily?day=' + day
  useEffect(() => {
    let current = true
    set(null)
    fail('')
    if (!online || !day) return
    api(path)
      .then((x) => {
        if (current) set(x)
      })
      .catch((e) => {
        if (current) fail(e.message)
      })
    return () => {
      current = false
    }
  }, [path, version, online])
  const people = readiness(c)
  const waiting = rows.filter(
    (b) =>
      b.status === 'confirmed' &&
      !b.paidAt &&
      (b.progress === 'finished' || b.end_at <= Date.now()),
  )
  const todo = rows.filter(
    (b) =>
      (b.status === 'pending' && b.start_at > Date.now()) ||
      (b.status === 'confirmed' &&
        !b.paidAt &&
        b.day === today &&
        ['offered', 'refused'].includes(b.progress)),
  )
  const closed = data?.closed && data.closed.hash === data.hash
  async function close() {
    if (!confirm('Ghi nhận sổ ' + day + ' với số thực thu ' + money(data.summary.cash) + '?'))
      return
    lock(true)
    try {
      await api(path, { hash: data.hash, revision: data.closed?.revision ?? 0 })
      refresh((v) => v + 1)
    } catch (e) {
      fail(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <div className="daily">
      <article>
        <h2>Việc cần xử lý · {today}</h2>
        <p>
          Chờ thu · {waiting.length}　 Cần duyệt hoặc giao lại · {todo.length}
        </p>
        {[...waiting, ...todo.filter((b) => !waiting.includes(b))].map((b) => (
          <p key={b.id}>
            <button className="alt" onClick={() => open(b.id)}>
              {waiting.includes(b)
                ? 'Chờ thu'
                : b.status === 'pending'
                  ? 'Chờ duyệt'
                  : 'Kiểm tra phân công'}{' '}
              · {b.day} {b.hour} · {b.label} · {b.id.slice(0, 8)}
            </button>
          </p>
        ))}
        <small>Gồm các lịch hệ thống trả về trong 30 ngày gần đây và lịch sắp tới.</small>
      </article>
      <article>
        <h2>Sẵn sàng phục vụ</h2>
        {['spas', 'staff'].map((view) => (
          <details key={view} open={view === 'spas'}>
            <summary>
              {view === 'spas' ? 'Tiệm' : 'Kỹ thuật viên'} ·{' '}
              {people.filter((p) => p.view === view && p.missing.length).length} cần kiểm tra
            </summary>
            {people
              .filter((p) => p.view === view)
              .map((p, i) => (
                <p key={i}>
                  <b>{p.name}</b> · {p.missing.join(', ') || 'Đủ thông tin cơ bản'}
                </p>
              ))}
            <button className="alt" onClick={() => navigate(view)}>
              Chỉnh hồ sơ {view === 'spas' ? 'tiệm' : 'KTV'}
            </button>
          </details>
        ))}
      </article>
      {online && (
        <article>
          <h2>Chốt sổ ngày</h2>
          <div className="row">
            <label>
              Ngày thu tại Việt Nam
              <input
                type="date"
                max={today}
                disabled={busy}
                value={day}
                onChange={(e) => {
                  set(null)
                  date(e.target.value)
                }}
              />
            </label>
            <button disabled={busy} className="alt" onClick={() => refresh((v) => v + 1)}>
              Tải sổ
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {data && (
            <>
              <div className="metrics">
                {Object.entries(labels).map(([k, label]) => (
                  <div className="metric" key={k}>
                    <small>{label}</small>
                    <strong>{k === 'count' ? data.summary[k] : money(data.summary[k])}</strong>
                  </div>
                ))}
              </div>
              <p>
                {closed
                  ? 'Đã chốt lần ' +
                    data.closed.revision +
                    ' · ' +
                    new Date(data.closed.at).toLocaleString('vi-VN')
                  : data.closed
                    ? 'Phát sinh sau chốt · Cần đối chiếu lại'
                    : 'Chưa chốt'}
              </p>
              {data.summary.errors.length > 0 && (
                <p role="alert">Lệch phân bổ · {data.summary.errors.join(', ')}</p>
              )}
              <div className="row">
                <button disabled={busy || closed || !!data.summary.errors.length} onClick={close}>
                  Chốt số đã thu
                </button>
                <button className="alt" onClick={() => download(day, data)}>
                  Xuất Excel đối soát
                </button>
              </div>
              <p>Chốt lưu số liệu tại thời điểm này. Không tự thu hoặc chuyển tiền.</p>
              {data.rows.map((r) => (
                <p key={r.booking}>
                  {r.service} · {money(actual(r))}{' '}
                  <button
                    className="alt"
                    onClick={() => {
                      pick(r)
                      requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
                    }}
                  >
                    In phiếu / PDF · {r.booking.slice(0, 8)}
                  </button>
                </p>
              ))}
              <h2>Công nợ hiện tại · mọi ngày</h2>
              {!data.debts.length && <p>Không còn khoản phải trả.</p>}
              {data.debts.map((d) => (
                <p key={d.key}>
                  <b>
                    {d.party === 'spa' ? 'Tiệm' : 'KTV'} · {d.name}
                  </b>{' '}
                  · Còn {money(d.balance)} · Đến hạn {money(d.due)}
                </p>
              ))}
              <button className="alt" onClick={() => navigate('revenue')}>
                Mở doanh thu và ghi chi trả
              </button>
            </>
          )}
        </article>
      )}
      <Backup />
      {print && (
        <section className="print-tn">
          <h1>{c.brand}</h1>
          <h2>Xác nhận đã thanh toán</h2>
          <p>
            {print.booking} ·{' '}
            {new Date(print.paid_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
          </p>
          <p>
            {print.service} · {money(print.amount)}
          </p>
          <p>Tip · {money(print.tip)}</p>
          <p>Gói và thẻ · {money(print.prepaid ?? 0)}</p>
          <h2>Đã thu {money(actual(print))}</h2>
          <small>Phiếu xác nhận thanh toán dịch vụ</small>
        </section>
      )}
    </div>
  )
}
