import { TripMap } from '../src/TripMap'
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CalendarDays,
  CalendarCheck,
  Wallet,
  Bell,
  LogOut,
  RefreshCw,
  MapPin,
  PhoneCall,
  Navigation,
  ChevronRight,
  CheckCircle2,
  Clock3,
  Coffee,
} from 'lucide-react'
import { setupEmail, signOutEmail, tokenFor } from '../src/email.ts'
import { Phone, stopPhone, startPhone } from '../src/Phone.tsx'
import { EmailForm } from '../src/EmailForm.tsx'
import { dateOptions } from '../src/booking.ts'
const root = document.getElementById('root')
const auth = setupEmail(JSON.parse(decodeURIComponent(root.dataset.config)), 'tn-ktv')
const brand = decodeURIComponent(root.dataset.brand)
startPhone()
const date = (d) => d.split('-').reverse().join('/')
const money = (n) => n.toLocaleString('vi-VN') + ' đ'
const label = {
  offered: 'Chờ phản hồi',
  accepted: 'Đã nhận',
  travel: 'Đang đi',
  arrived: 'Đã đến',
  started: 'Đang làm',
  finished: 'Hoàn thành',
}
const names = ['Ca làm', 'Lịch tuần', 'Thu nhập', 'Thông báo']
const icons = [CalendarCheck, CalendarDays, Wallet, Bell]
const today = () => dateOptions(Date.now(), 1)[0]
const weekday = (d) =>
  ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(d + 'T00:00Z').getUTCDay()]
async function api(body, path = '/team') {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'X-FamilyBox-Session': await tokenFor(),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(Error(data.error || 'Vui lòng tải lại.'), { status: res.status })
  return data
}
const pushApi = (body) => api(body, '/team/push')
function Job({ b, busy, run, city, now }) {
  const [reject, show] = useState(false)
  const [payment, pay] = useState(b.group ? 'desk' : 'tech')
  const send = (action, extra = {}) => run({ action, id: b.id, revision: b.revision, ...extra })
  const dest = b.lat != null && b.lng != null ? b.lat + ',' + b.lng : b.place + ', ' + city
  const done = b.stage === 'finished'
  const late = b.end <= now && ['offered', 'accepted'].includes(b.stage)
  return (
    <article>
      <div className="line">
        <span className="time">
          {b.hour} <small>{date(b.day)}</small>
        </span>
        <b className={'badge ' + b.stage}>{label[b.stage]}</b>
      </div>
      {b.lead && ['accepted', 'travel', 'arrived', 'started'].includes(b.stage) && (
        <TripMap
          travel={b.stage === 'travel'}
          request={(body) => api(body, '/team/trip/' + b.id)}
        />
      )}
      <h3>{b.service}</h3>{b.group && <p>Ca nhóm · Quầy ghi thu một lần cho cả nhóm</p>}
      <div className="meta">
        {b.duration} phút · {b.mode === 'home' ? 'Tại nhà' : 'Tại spa'} · {money(b.price)}
      </div>
      <p className="pin">
        <MapPin />
        {b.place || b.area}
      </p>
      {b.name && <strong>{b.name}</strong>}
      {b.phone && (
        <div className="pair">
          <a href={'tel:' + b.phone}>
            <PhoneCall /> Gọi khách
          </a>
          {b.place && (
            <a
              href={
                'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest)
              }
              target="_blank"
              rel="noreferrer"
            >
              <Navigation />
              Chỉ đường
            </a>
          )}
        </div>
      )}
      {b.change ? (
        <p className="info">Đang chờ xử lý đổi giờ. Liên hệ điều phối.</p>
      ) : late ? (
        <p className="info">Đã qua ca. Liên hệ điều phối để cập nhật.</p>
      ) : done ? (
        <p className="info">{b.paid ? 'Đã ghi thu' : 'Đang chờ quầy ghi thu'}</p>
      ) : (
        <fieldset disabled={busy}>
          {b.stage === 'offered' && (
            <>
              <small>Thông tin liên hệ khách sẽ hiện sau khi bạn nhận ca.</small>
              <div className="pair">
                <button className="pale" onClick={() => show(!reject)}>
                  {reject ? 'Quay lại' : 'Từ chối'}
                </button>
                <button onClick={() => send('accepted')}>
                  Nhận ca <ChevronRight />
                </button>
              </div>
              {reject && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    send('refused', { reason: e.currentTarget.elements.reason.value })
                  }}
                >
                  <label>
                    Lý do gửi điều phối
                    <input name="reason" required minLength={2} maxLength={180} />
                  </label>
                  <button className="danger">Xác nhận từ chối</button>
                </form>
              )}
            </>
          )}
          {b.stage === 'accepted' && b.mode === 'home' && (
            <button onClick={() => send('travel')}>Bắt đầu di chuyển</button>
          )}
          {(b.stage === 'travel' || (b.stage === 'accepted' && b.mode === 'spa')) && (
            <button onClick={() => send('arrived')}>Tôi đã đến nơi</button>
          )}
          {b.stage === 'arrived' && (
            <button onClick={() => send('started')}>Bắt đầu dịch vụ</button>
          )}
          {b.stage === 'started' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget),
                  tip = Number(f.get('tip')),
                  amount = Number(f.get('amount'))
                if (
                  confirm(
                    payment === 'tech'
                      ? 'Xác nhận đã thu ' + money(amount + tip) + ' gồm tiền tip?'
                      : 'Hoàn thành dịch vụ và để quầy ghi thu?',
                  )
                )
                  send('finished', { payment, amount, tip })
              }}
            >
              <label>
                Thanh toán
                <select value={payment} onChange={(e) => pay(e.target.value)}>
                  {!b.group && <option value="tech">Tôi trực tiếp thu tiền</option>}
                  <option value="desk">Quầy phụ trách thu</option>
                </select>
              </label>
              {payment === 'tech' && (
                <>
                  <label>
                    Đã thu dịch vụ (đồng)
                    <input
                      type="number"
                      inputMode="numeric"
                      name="amount"
                      min={b.price}
                      max={b.price}
                      placeholder={String(b.price)}
                      required
                    />
                  </label>
                  <label>
                    Tip (đồng)
                    <input
                      type="number"
                      name="tip"
                      inputMode="numeric"
                      min="0"
                      max="100000000"
                      defaultValue="0"
                      required
                    />
                  </label>
                </>
              )}
              {now < b.end && (
                <small>
                  Ghi thu từ{' '}
                  {new Date(b.end).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Asia/Ho_Chi_Minh',
                  })}{' '}
                  sau khi kết thúc buổi.
                </small>
              )}
              <button disabled={now < b.end}>Xác nhận hoàn thành</button>
            </form>
          )}
        </fieldset>
      )}
      <small className="code">#{b.id.slice(0, 8).toUpperCase()}</small>
    </article>
  )
}
function Jobs({ data, busy, run, now }) {
  const [filter, set] = useState(0)
  const active = data.orders.filter(b => b.stage !== 'finished').sort((a,b) => a.start - b.start)
  const next = active.find(b => ['travel','arrived','started'].includes(b.stage)) ?? active.find(b => b.end > now)
  const groups = [
    next ? [next, ...active.filter(b => b.id !== next.id)] : active,
    data.orders.filter((b) => b.stage === 'offered'),
    data.orders.filter((b) => b.stage === 'finished'),
  ]
  return (
    <>
      <section className="hero">
        <div className="line">
          <b>{data.ready ? 'Sẵn sàng nhận ca' : 'Đã tạm dừng'}</b>
          <button
            disabled={busy}
            role="switch"
            aria-label="Sẵn sàng nhận ca"
            aria-checked={data.ready}
            onClick={() => run({ action: 'ready', ready: !data.ready, version: data.version })}
          >
            <i />
          </button>
        </div>
        <strong>{groups[0].filter((b) => b.day === today()).length} ca hôm nay</strong>
        <small>Giờ Việt Nam · {date(today())}</small>
        <p>
          {data.ready
            ? 'Hệ thống ghép lịch theo ca và khu vực đã đăng ký.'
            : 'Các lịch đã phân vẫn giữ nguyên.'}
        </p>
      </section>
      <div className="tabs">
        {['Lịch hẹn', 'Chờ nhận', 'Đã xong'].map((t, i) => (
          <button key={i} aria-pressed={i === filter} onClick={() => set(i)}>
            {t} · {groups[i].length}
          </button>
        ))}
      </div>
      {groups[filter].map((b) => (
        <section key={b.id + ':' + b.revision}>
          {filter === 0 && next?.id === b.id && <h2>Ca tiếp theo</h2>}
          <Job {...{ b, busy, run, city: data.city, now }} />
          {data.dispatchPhone && <a className="pale" href={'tel:' + data.dispatchPhone}>Gọi điều phối</a>}
        </section>
      ))}
      {!groups[filter].length && (
        <div className="empty">
          <Coffee />
          <h3>Chưa có ca trong mục này</h3>
          <p>Bật thông báo để nhận tin khi có lịch mới.</p>
        </div>
      )}
    </>
  )
}
function Shifts({ data, run, busy }) {
  const days = dateOptions(Date.now(), 60)
  const [day, pick] = useState(days[0])
  const c = data.calendar
  const hours = (d) => {
    const shifts = c.shifts.filter((s) => s.day === d)
    if (c.off.includes(d)) return 'Nghỉ'
    if (shifts.length) return shifts.map((s) => s.open + ' – ' + s.close).join(', ')
    return c.week.includes(new Date(d + 'T00:00Z').getUTCDay()) ? c.open + ' – ' + c.close : 'Nghỉ'
  }
  const shift = c.shifts.find((s) => s.day === day) || c
  const [kind, select] = useState('shift')
  const start = Math.floor(Math.max(0, days.indexOf(day)) / 7) * 7
  return (
    <>
      <h2>Lịch làm việc</h2>
      <article>
        <label>
          Ngày đăng ký
          <input
            type="date"
            min={days[0]}
            max={days.at(-1)}
            value={day}
            onChange={(e) => {
              if (days.includes(e.target.value)) pick(e.target.value)
            }}
          />
        </label>
        <div className="strip">
          {days.slice(start, start + 7).map((d) => (
            <button aria-label={weekday(d) + ' · ' + date(d)} key={d} onClick={() => pick(d)} aria-pressed={day === d}>
              {weekday(d)}
              <b>{d.slice(-2)}</b>
            </button>
          ))}
        </div>
        <p className="pin">
          <Clock3 />
          {date(day)} · {hours(day)}
        </p>
        <form
          key={day + data.version}
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            if (confirm('Cập nhật lịch riêng ngày ' + date(day) + '?'))
              run({
                action: 'calendar',
                day,
                kind,
                open: f.get('open'),
                close: f.get('close'),
                version: data.version,
              })
          }}
        >
          <label>
            Thay đổi
            <select value={kind} onChange={(e) => select(e.target.value)}>
              <option value="shift">Đăng ký ca riêng</option>
              <option value="off">Nghỉ cả ngày</option>
              <option value="reset">Dùng lại lịch tuần</option>
            </select>
          </label>
          {kind === 'shift' && (
            <div className="pair">
              <label>
                Bắt đầu
                <input name="open" type="time" defaultValue={shift.open} required />
              </label>
              <label>
                Kết thúc
                <input name="close" type="time" defaultValue={shift.close} required />
              </label>
            </div>
          )}
          <small>
            Thay thế ca riêng trong ngày. Lịch đã phân cần được điều phối xử lý trước nếu trùng giờ.
          </small>
          <button disabled={busy}>Lưu lịch làm việc</button>
        </form>
      </article>
      <article>
        <h3>Tuần đang xem</h3>
        {days.slice(start, start + 7).map((d) => (
          <p className="line" key={d}>
            <span>
              {weekday(d)} · {date(d)}
            </span>
            <b>{hours(d)}</b>
          </p>
        ))}
      </article>
    </>
  )
}
function Income({ rows }) {
  const [month, pick] = useState(today().slice(0, 7))
  const list = rows.filter((r) => r.day.startsWith(month))
  const sum = (field, arr = list) => money(arr.reduce((v, r) => v + r[field], 0))
  const due = rows.filter((r) => !r.settled)
  return (
    <>
      <h2>Thu nhập của tôi</h2>
      <section className="hero">
        <label>
          Tháng thu tiền
          <input type="month" value={month} onChange={(e) => pick(e.target.value)} />
        </label>
        <strong>{sum('amount')}</strong>
        <p className="line">
          Hoa hồng <b>{sum('commission')}</b>
        </p>
        <p className="line">
          Tiền tip <b>{sum('tip')}</b>
        </p>
      </section>
      <article>
        <h3>Chưa đối soát · mọi tháng</h3>
        <p className="line">
          Cần nộp <b>{sum('payable', due)}</b>
        </p>
        <p className="line">
          Chờ nhận <b>{sum('receivable', due)}</b>
        </p>
        {due.some((r) => !r.holder) && <small>Phiếu cũ thiếu bên thu chưa được tính.</small>}
      </article>
      <h3>{list.length} phiếu trong tháng</h3>
      {list.map((r) => (
        <article key={r.id}>
          <div className="line">
            <b>{r.service}</b>
            <strong>{money(r.amount)}</strong>
          </div>
          <p>
            {date(r.day)} · #{r.id.slice(0, 8)}
          </p>
          <small>
            Hoa hồng {money(r.commission)} · Tip {money(r.tip)}
          </small>
          <p className="pin">
            <CheckCircle2 />
            {r.settled
              ? 'Đã đối soát'
              : !r.holder
                ? 'Cần đối chiếu với spa'
                : r.holder === 'tech'
                  ? 'Cần nộp ' + money(r.payable)
                  : 'Chờ nhận ' + money(r.receivable)}
          </p>
          {r.due && !r.settled && <small>Hạn {date(dateOptions(r.due, 1)[0])}</small>}
        </article>
      ))}
    </>
  )
}
function App() {
  const [data, set] = useState(null),
    [tab, go] = useState(0),
    [busy, lock] = useState(false),
    [message, note] = useState(''),
    [ready, start] = useState(false),
    [now, tick] = useState(Date.now)
  const seq = useRef(0)
  async function load() {
    const n = ++seq.current
    const value = await api()
    if (n === seq.current) set(value)
  }
  async function refresh() {
    try {
      await load()
    } catch (e) {
      if ([401, 403].includes(e.status)) {
        set(null)
        await signOutEmail()
      }
      note(e.message)
    }
  }
  async function run(body) {
    if (busy) return
    lock(true)
    note('')
    try {
      await api(body)
      await load()
      note('Đã cập nhật.')
    } catch (e) {
      note(e.message)
      await refresh()
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    auth.authStateReady().then(async () => {
      if (auth.currentUser?.emailVerified) await refresh()
      start(true)
    })
  }, [])
  useEffect(() => {
    if (!data || busy) return
    const update = () => {
      tick(Date.now())
      if (!document.hidden) void refresh()
    }
    const show = (e) => {
      if (e.data === 'open-appointments') {
        go(0)
        update()
      }
    }
    const timer = setInterval(update, 60000)
    document.addEventListener('visibilitychange', update)
    navigator.serviceWorker?.addEventListener('message', show)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
      navigator.serviceWorker?.removeEventListener('message', show)
    }
  }, [!!data, busy])
  if (!data)
    return (
      <main className="gate">
        <div className="seal">
          <img src="./lotus-192.png" alt="" />
        </div>
        <small>{brand}</small>
        <h1>Ứng dụng kỹ thuật viên</h1>
        {message && <p role="alert">{message}</p>}
        {ready ? (
          <article>
            <EmailForm team done={load} />
          </article>
        ) : (
          <p>Đang mở ca làm…</p>
        )}
        <p>
          Chưa có tài khoản? Nhờ chủ spa nhập email vào hồ sơ KTV rồi tạo tài khoản tại đây. Nếu đã
          dùng email này để đặt lịch, bạn có thể đăng nhập ngay.
        </p>
      </main>
    )
  return (
    <main>
      <header>
        <div>
          <small>{brand} · KỸ THUẬT VIÊN</small>
          <h1>{data.name}</h1>
        </div>
        <button
          aria-label="Tải lại"
          disabled={busy}
          onClick={() => {
            note('')
            refresh()
          }}
        >
          <RefreshCw />
        </button>
        <button
          aria-label="Đăng xuất"
          disabled={busy}
          onClick={async () => {
            if (confirm('Đăng xuất và tắt thông báo trên máy này?')) {
              await stopPhone(pushApi).catch(() => {})
              await signOutEmail()
              location.reload()
            }
          }}
        >
          <LogOut />
        </button>
      </header>
      {message && (
        <div className="result" role="status">
          {message}
          <button aria-label="Đóng" onClick={() => note('')}>
            ×
          </button>
        </div>
      )}
      {tab === 0 && <Jobs {...{ data, run, busy, now }} />}
      {tab === 1 && <Shifts {...{ data, run, busy }} />}
      {tab === 2 && <Income rows={data.income} />}
      {tab === 3 && <Phone team call={pushApi} />}
      <nav aria-label="Chuyên mục kỹ thuật viên">
        {names.map((name, i) => {
          const Icon = icons[i]
          return (
            <button
              key={i}
              aria-current={tab === i ? 'page' : undefined}
              onClick={() => {
                go(i)
                note('')
                window.scrollTo(0, 0)
              }}
            >
              <Icon />
              {name}
            </button>
          )
        })}
      </nav>
    </main>
  )
}
createRoot(root).render(<App />)
