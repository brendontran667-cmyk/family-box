import {LinkedOrder,useLinkedOrder,orderId} from '../src/LinkedOrder'
import {checkConnection} from './connection.js'
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CalendarDays,
  Store,
  Users,
  Flower2,
  Wallet,
  Star,
  Bell,
  RefreshCw,
  LogOut,
  Download,
  Plus,
  MapPin,
  Check,
  Camera,
} from 'lucide-react'
import { setupEmail, tokenFor, signOutEmail } from '../src/email.ts'
import { EmailForm } from '../src/EmailForm.tsx'
import { Phone, stopPhone } from '../src/Phone.tsx'
import { prepare } from './photos.jsx'
import { workbook } from './workbook.js'
const root = document.getElementById('root')
const auth = setupEmail(JSON.parse(decodeURIComponent(root.dataset.config)), 'tn-partner')
const brand = decodeURIComponent(root.dataset.brand)
const names = ['Lịch hẹn', 'Tiệm', 'Dịch vụ', 'KTV', 'Doanh thu', 'Đánh giá', 'Thông báo']
const icons = [CalendarDays, Store, Flower2, Users, Wallet, Star, Bell]
const money = (n) => (n || 0).toLocaleString('vi-VN') + ' đ'
const date = (d) => d?.split('-').reverse().join('/')
const localDay = (now = Date.now()) => new Date(now + 25200000).toISOString().slice(0, 10)
const sum = (rows, k) => rows.reduce((n, r) => n + (r[k] || 0), 0)
const avg = (rows) => (rows.length ? (sum(rows, 'stars') / rows.length).toFixed(1) + ' ★' : '—')
const toggle = (array, id) => (array.includes(id) ? array.filter((x) => x !== id) : [...array, id])
const image = (key) => (key?.startsWith('data:') ? key : '/media/' + key)
async function api(body, path = 'api') {
  if(body) checkConnection()
  const res = await fetch('/partner/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-FamilyBox-Session': await tokenFor(), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(Error(data.error || 'Vui lòng thử lại.'), { status: res.status })
  return data
}
const push = (body) => api(body, 'push')
function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  )
}
const stages = {
  offered: 'Chờ nhận',
  accepted: 'Đã nhận',
  travel: 'Đang đi',
  arrived: 'Đã đến',
  started: 'Đang làm',
  finished: 'Hoàn thành',
}
function Appointment({ b, run }) {
  const [tech, set] = useState(
    b.options.find((x) => x.techId === b.preferred)?.techId ?? b.options[0]?.techId,
  )

  const send = (action, data = {}) => run({ action, id: b.id, revision: b.updated_at, ...data })
  const change = b.change?.expiresAt > Date.now() ? b.change : null
  const pending = b.status === 'pending' && b.start_at > Date.now()
  const due = b.status === 'confirmed' && !b.paidAt && b.end_at <= Date.now()
  const status = b.paidAt
    ? 'Đã thu'
    : due
      ? 'Chờ chủ nền tảng thu'
      : pending
        ? 'Chờ duyệt'
        : {
            confirmed: 'Đã xác nhận',
            pending: 'Hết hạn',
            declined: 'Từ chối',
            cancelled: 'Đã hủy',
          }[b.status]
  return (
    <article>
      <div className="line">
        <b>
          {b.hour} · {date(b.day)}
        </b>
        <span className={pending || due || change ? 'tag hot' : 'tag'}>{status}</span>
      </div>
      <h3>
        {b.name} · {b.groupSize || 1} khách
      </h3>
      <p>
        {b.label} · {b.duration} phút · <strong>{money(b.price)}</strong>
      </p>
      <div className="line">
        <a href={'tel:' + b.phone}>{b.phone}</a>
        <small>#{b.id.slice(0, 8)}</small>
      </div>
      {b.refusal && (
        <p>
          {b.refusal.name} đã từ chối · {b.refusal.reason}
        </p>
      )}
      {b.status === 'confirmed' &&
        b.groupAssignments?.map((x, i) => (
          <p key={x.techId}>
            {x.name} ·{' '}
            {
              stages[
                b.paidAt
                  ? 'finished'
                  : (i ? b.teamProgress?.[x.techId]?.stage : b.progress) || 'offered'
              ]
            }
          </p>
        ))}
      {change && (
        <div className="notice">
          <b>
            Đề nghị đổi sang {change.hour} · {date(change.day)}
          </b>
          <div className="actions">
            {[true, false].map((approve) => (
              <button
                key={String(approve)}
                className={approve ? 'primary' : ''}
                onClick={() => send('move', { approve, ref: change.ref })}
              >
                {approve ? 'Duyệt đổi giờ' : 'Giữ lịch cũ'}
              </button>
            ))}
          </div>
        </div>
      )}
      {pending && !change && (
        <>
          <label>
            KTV chính
            <select value={tech ?? ''} onChange={(e) => set(Number(e.target.value))}>
              {!b.options.length && <option>Chưa có KTV trống</option>}
              {b.options.map((x) => (
                <option key={x.techId} value={x.techId}>
                  {x.name}
                  {x.techId === b.preferred ? ' · Khách chọn' : ''}
                </option>
              ))}
            </select>
          </label>
          {b.groupSize > 1 && (
            <small>Hệ thống phân thêm {b.groupSize - 1} KTV trống cùng giờ khi xác nhận.</small>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={
                !b.options.some((x) => x.techId === tech) || b.options.length < (b.groupSize || 1)
              }
              onClick={() => send('confirmed', { techId: tech })}
            >
              Xác nhận lịch
            </button>
            <button onClick={() => confirm('Từ chối lịch của ' + b.name + '?') && send('declined')}>
              Từ chối
            </button>
          </div>
        </>
      )}
      {due && <p>Chờ chủ nền tảng xác nhận thanh toán. Tiệm không thu tiền dịch vụ hoặc tip.</p>}
    </article>
  )
}
function Orders({ data, run }) {
  const [filter, choose] = useState('Cần xử lý'),
    [query, search] = useState(''),
    [day, pick] = useState('')
  const now = Date.now(),
    orders = data.orders
  const filterBy = {
    'Cần xử lý': (b) =>
      b.change?.expiresAt > now ||
      (b.status === 'pending' && b.start_at > now),
    'Chờ nền tảng thu': b=>b.status==='confirmed' && !b.paidAt && b.end_at<=now,
    'Sắp tới': (b) => b.status === 'confirmed' && b.end_at > now,
    'Đã thu': (b) => b.paidAt,
    'Tất cả': () => true,
  }
  const today = orders.filter((b) => b.day === localDay() && b.status === 'confirmed')
  const rows = orders
    .filter(
      (b) =>
        filterBy[filter](b) &&
        (!day || day === b.day) &&
        [b.name, b.id, b.phone, b.technician, b.label]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) =>
      filter === 'Sắp tới' || filter === 'Cần xử lý'
        ? a.start_at - b.start_at
        : b.start_at - a.start_at,
    )
  return (
    <>
      <Metrics
        items={[
          ['Lịch hôm nay', today.length],
          ['Cần xử lý', orders.filter(filterBy['Cần xử lý']).length],
          [
            'Đã thu hôm nay',
            money(
              sum(
                data.income.filter((r) => r.day === localDay()),
                'amount',
              ),
            ),
          ],
        ]}
      />
      <div className="filters">
        {Object.keys(filterBy).map((k) => (
          <button key={k} aria-pressed={filter === k} onClick={() => choose(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="pair">
        <input
          aria-label="Tìm lịch"
          type="search"
          placeholder="Tên, điện thoại, mã đơn"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <input
          aria-label="Ngày hẹn"
          type="date"
          value={day}
          onChange={(e) => pick(e.target.value)}
        />
      </div>
      <small>{rows.length} lịch · Hiển thị lịch sắp tới và 30 ngày gần nhất</small>
      <div className="tiles">
        {rows.map((b) => (
          <Appointment key={b.id + '-' + b.updated_at} b={b} run={run} />
        ))}
      </div>
      {!rows.length && (
        <article className="empty">
          <CalendarDays />
          <h3>Không có lịch trong mục này</h3>
          <button
            onClick={() => {
              choose('Tất cả')
              search('')
              pick('')
            }}
          >
            Xem tất cả lịch
          </button>
        </article>
      )}
    </>
  )
}
function Picture({ label, value, onChange, kind = 'spas' }) {
  const [error, fail] = useState(''),
    [busy, set] = useState(false)
  return (
    <div className="photo">
      {value && <img src={image(value)} alt={label} />}
      <label>
        <Camera />
        {busy ? 'Đang xử lý…' : label}
        <input
          disabled={busy}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const f = e.target.files[0]
            if (!f) return
            e.target.value = ''
            set(true)
            fail('')
            try {
              onChange(await prepare(f, kind))
            } catch (e) {
              fail(e.message)
            } finally {
              set(false)
            }
          }}
        />
      </label>
      {value && (
        <button type="button" onClick={() => onChange('')}>
          Gỡ ảnh
        </button>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
function Input({ x, set, k, label, type = 'text', ...rest }) {
  return (
    <label>
      {label}
      <input
        type={type}
        value={x[k] ?? ''}
        onChange={(e) =>
          set({
            ...x,
            [k]:
              type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value,
          })
        }
        {...rest}
      />
    </label>
  )
}
function Calendar({ x, set }) {
  const [day, datePick] = useState(''),
    [start, a] = useState('09:00'),
    [end, b] = useState('18:00')
  const off = x.off ?? [],
    shifts = x.shifts ?? []
  return (
    <>
      <h3>Lịch làm việc</h3>
      <div className="pair">
        <Input x={x} set={set} k="open" label="Bắt đầu" type="time" required />
        <Input x={x} set={set} k="close" label="Kết thúc" type="time" required />
      </div>
      <div className="filters">
        {['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map((d, i) => (
          <button
            type="button"
            aria-pressed={x.week.includes(i)}
            key={d}
            onClick={() => set({ ...x, week: toggle(x.week, i) })}
          >
            {d}
          </button>
        ))}
      </div>
      <details>
        <summary>Ngày nghỉ & ca riêng ({off.length + shifts.length})</summary>
        <label>
          Chọn ngày
          <input type="date" value={day} onChange={(e) => datePick(e.target.value)} />
        </label>
        <div className="pair">
          <label>
            Từ
            <input type="time" value={start} onChange={(e) => a(e.target.value)} />
          </label>
          <label>
            Đến
            <input type="time" value={end} onChange={(e) => b(e.target.value)} />
          </label>
        </div>
        <div className="actions">
          <button
            type="button"
            disabled={!day}
            onClick={() =>
              set({
                ...x,
                off: [...new Set([...off, day])],
                shifts: shifts.filter((v) => v.day !== day),
              })
            }
          >
            Thêm ngày nghỉ
          </button>
          <button
            type="button"
            disabled={!day || !start || end <= start}
            onClick={() =>
              set({
                ...x,
                off: off.filter((d) => d !== day),
                shifts: [...shifts, { day, open: start, close: end }],
              })
            }
          >
            Thêm ca
          </button>
        </div>
        {off.map((d) => (
          <button
            type="button"
            key={d}
            onClick={() => set({ ...x, off: off.filter((v) => v !== d) })}
          >
            {date(d)} · Nghỉ ×
          </button>
        ))}
        {shifts.map((v, i) => (
          <button
            type="button"
            key={i}
            onClick={() => set({ ...x, shifts: shifts.filter((_, j) => j !== i) })}
          >
            {date(v.day)} · {v.open} – {v.close} ×
          </button>
        ))}
      </details>
    </>
  )
}
function Shop({ data, run }) {
  const [x, set] = useState(data.shop)
  const fields = { x, set }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run({
          action: 'shop',
          data: { ...x, lat: x.lat === '' ? null : x.lat, lng: x.lng === '' ? null : x.lng },
        })
      }}
    >
      <article>
        <h3>Thông tin tại {data.area}</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={x.accepting !== false}
            onChange={(e) => set({ ...x, accepting: e.target.checked })}
          />
          Nhận lịch mới
        </label>
        <Input {...fields} k="name" label="Tên tiệm" required maxLength={80} />
        <div className="pair">
          <Input {...fields} k="phone" type="tel" label="Điện thoại" />
          <Input {...fields} k="rooms" type="number" min="1" max="100" label="Số phòng" required />
        </div>
        <Input {...fields} k="address" label="Địa chỉ" minLength={6} required />
        <div className="pair">
          {['lat', 'lng'].map((k, i) => (
            <Input
              key={k}
              {...fields}
              k={k}
              label={i ? 'Kinh độ' : 'Vĩ độ'}
              type="number"
              step="any"
            />
          ))}
        </div>
        <a
          href={
            'https://maps.google.com/?q=' +
            encodeURIComponent(x.lat && x.lng ? x.lat + ',' + x.lng : x.address + ' ' + data.area)
          }
          target="_blank"
          rel="noreferrer"
        >
          <MapPin /> Kiểm tra vị trí trên Google Maps
        </a>
        <Calendar {...fields} />
      </article>
      <article>
        <h3>Hình ảnh</h3>
        <p>Tối đa 2 ảnh mới mỗi lần lưu. Thư viện chứa tối đa 8 ảnh.</p>
        <Picture
          label="Logo"
          kind="logo"
          value={x.logo}
          onChange={(logo) => set((v) => ({ ...v, logo }))}
        />
        <Picture
          label="Ảnh bìa"
          value={x.image}
          onChange={(image) => set((v) => ({ ...v, image }))}
        />
        {x.gallery?.map((g, i) => (
          <div className="line" key={i}>
            <img width="110" src={image(g)} alt={'Ảnh ' + (i + 1)} />
            <button
              type="button"
              onClick={() => set({ ...x, gallery: x.gallery.filter((_, j) => j !== i) })}
            >
              Gỡ ảnh {i + 1}
            </button>
          </div>
        ))}
        {(x.gallery?.length ?? 0) < 8 && (
          <Picture
            label="Thêm vào thư viện"
            onChange={(g) => set((v) => ({ ...v, gallery: [...(v.gallery ?? []), g] }))}
          />
        )}
      </article>
      <button className="save primary">
        <Check /> Lưu thông tin tiệm
      </button>
    </form>
  )
}
function Services({ data, run }) {
  const [ids, select] = useState(
    data.shop.services.filter((id) => data.services.some((s) => s.id === id)),
  )
  const [prices, set] = useState(data.shop.prices ?? [])
  const [query, search] = useState('')
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          run({ action: 'propose', name: f.get('name'), description: f.get('description') })
        }}
      >
        <details>
          <summary>Đề xuất dịch vụ mới ({data.proposals.length})</summary>
          <label>
            Tên dịch vụ
            <input name="name" required minLength="2" maxLength="120" />
          </label>
          <label>
            Mô tả, thời lượng và giá dự kiến
            <textarea name="description" required minLength="2" maxLength="500" />
          </label>
          <button>Gửi đề xuất</button>
          {data.proposals.map((p) => (
            <p key={p.id}>
              {p.name} ·{' '}
              {{ accepted: 'Đã duyệt', declined: 'Từ chối', pending: 'Chờ duyệt' }[p.status]}{' '}
              {p.note}
            </p>
          ))}
        </details>
      </form>
      <input
        type="search"
        placeholder="Tìm dịch vụ"
        aria-label="Tìm dịch vụ"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <p>
        Đang mở {ids.length}/{data.services.length} dịch vụ. Để trống giá riêng để dùng giá mặc
        định.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run({
            action: 'services',
            data: { services: ids, prices: prices.filter((p) => ids.includes(p.service)) },
          })
        }}
      >
        {data.services
          .filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()))
          .map((s) => (
            <article key={s.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={ids.includes(s.id)}
                  onChange={() => select(toggle(ids, s.id))}
                />
                {s.name}
              </label>
              {ids.includes(s.id) && (
                <div className="rates">
                  {s.minutes.map((duration, i) => {
                    const match = (p) => p.service === s.id && p.duration === duration
                    return (
                      <label key={duration}>
                        {duration} phút · {money(s.spa[i])}
                        <input
                          type="number"
                          min={1000}
                          max={100000000}
                          placeholder="Giá riêng (đ)"
                          value={prices.find(match)?.price ?? ''}
                          onChange={(e) =>
                            set([
                              ...prices.filter((p) => !match(p)),
                              ...(e.target.value
                                ? [{ service: s.id, duration, price: Number(e.target.value) }]
                                : []),
                            ])
                          }
                        />
                      </label>
                    )
                  })}
                </div>
              )}
            </article>
          ))}
        <button className="save primary" disabled={!ids.length}>
          Lưu dịch vụ và giá
        </button>
      </form>
    </>
  )
}
function Staff({ data, run }) {
  const [x, set] = useState(null)
  const allowed = data.services.filter((s) => data.shop.services.includes(s.id))
  const initial = {
    name: '',
    bio: '',
    years: 0,
    services: allowed.map((s) => s.id),
    open: data.shop.open,
    close: data.shop.close,
    week: data.shop.week,
    off: [],
    shifts: [],
  }
  if (x)
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (await run({ action: x.id == null ? 'addStaff' : 'staff', data: x })) set(null)
        }}
      >
        <button type="button" onClick={() => set(null)}>
          ← Danh sách KTV
        </button>
        <article>
          <h3>{x.id == null ? 'Thêm KTV' : 'Hồ sơ tại tiệm'}</h3>
          <Picture
            label="Ảnh KTV"
            kind="staff"
            value={x.image}
            onChange={(image) => set((v) => ({ ...v, image }))}
          />
          <div className="pair">
            <Input x={x} set={set} k="name" label="Tên KTV" required />
            <Input
              x={x}
              set={set}
              k="years"
              type="number"
              label="Số năm kinh nghiệm"
              min="0"
              max="65"
              required
            />
          </div>
          <label>
            Giới thiệu và kỹ năng
            <textarea
              maxLength={300}
              value={x.bio || ''}
              onChange={(e) => set({ ...x, bio: e.target.value })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={!!x.paused}
              disabled={x.globalPause}
              onChange={(e) => set({ ...x, paused: e.target.checked })}
            />
            Tạm ngừng nhận ca tại tiệm
          </label>
          <Calendar x={x} set={set} />
          <details>
            <summary>Dịch vụ phụ trách ({x.services.length})</summary>
            {allowed.map((s) => (
              <label key={s.id} className="check">
                <input
                  type="checkbox"
                  checked={x.services.includes(s.id)}
                  onChange={() => set({ ...x, services: toggle(x.services, s.id) })}
                />
                {s.name}
              </label>
            ))}
          </details>
        </article>
        <button className="save primary">Lưu hồ sơ KTV</button>
      </form>
    )
  return (
    <>
      <div className="line">
        <b>{data.staff.length} kỹ thuật viên</b>
        <button className="primary" onClick={() => set(initial)}>
          <Plus /> Thêm KTV
        </button>
      </div>
      <p>Thay đổi chỉ áp dụng tại tiệm này. Quản trị tổng phụ trách liên kết email đăng nhập.</p>
      <div className="tiles">
        {data.staff.map((t) => {
          const jobs = data.income.filter((r) =>
            r.splits?.length ? r.splits.some((x) => x.techId === t.id) : r.tech_id === t.id,
          )
          const reviews = jobs.flatMap((r) => r.reviews.filter((x) => x.tech_id === t.id))
          const earned = jobs.reduce((n, r) => {
            const part = r.splits?.find((x) => x.techId === t.id)
            return n + (part ? part.commission + part.tip : r.tech_amount)
          }, 0)
          return (
            <article key={t.id}>
              <div className="person">
                {t.image && <img src={image(t.image)} alt="" />}
                <div>
                  <h3>{t.name}</h3>
                  <small>
                    {t.paused ? 'Tạm nghỉ' : t.open + ' – ' + t.close} ·{' '}
                    {t.linked ? 'Đã liên kết' : 'Chưa có tài khoản'}
                  </small>
                </div>
              </div>
              <p>
                {jobs.length} ca đã thu · {avg(reviews)} · {money(earned)} gồm tip
              </p>
              <div className="actions">
                <button
                  onClick={() =>
                    set({
                      ...t,
                      services: t.services.filter((id) => allowed.some((s) => s.id === id)),
                    })
                  }
                >
                  Sửa hồ sơ
                </button>
                <button
                  onClick={() =>
                    confirm('Gỡ ' + t.name + ' khỏi lịch tại tiệm? Lịch sử vẫn được giữ.') &&
                    run({ action: 'removeStaff', data: { id: t.id } })
                  }
                >
                  Gỡ khỏi tiệm
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}
const party = { tech: 'KTV', spa: 'Tiệm', platform: 'Nền tảng' }
function Balance({ r }) {
  return (
    <details>
      <summary>
        {date(r.day)} · {r.service} · {money(r.amount)}
      </summary>
      <p>
        #{r.booking.slice(0, 8)} · {party[r.holder]} giữ tiền ·{' '}
        {r.settled_at ? 'Đã đối soát' : 'Chưa tất toán'}
      </p>
      <p>
        KTV gồm tip {money(r.tech_amount)} · Tiệm {money(r.spa_amount)} · Nền tảng{' '}
        {money(r.platform)}
      </p>
      {r.splits?.map((x) => (
        <p key={x.techId}>
          {x.name} · {money(x.commission)} + tip {money(x.tip)}
        </p>
      ))}
      {Object.keys(party).map((p) =>
        r.balances[p] > 0 ? (
          <p key={p}>
            {party[r.holder]} còn trả {party[p]} {money(r.balances[p])}
          </p>
        ) : null,
      )}
      {r.transfers?.map((x) => (
        <p key={x.reference}>
          {date(localDay(x.at))} · {party[x.party]} · {money(x.amount)} · {x.reference}
        </p>
      ))}
      {r.settled_at ? (
        <small>Hoàn tất {date(localDay(r.settled_at))}</small>
      ) : (
        r.due && <small>Hạn {date(localDay(r.due))}</small>
      )}
    </details>
  )
}
function Revenue({ data }) {
  const [range, choose] = useState('Tháng'),
    [day, set] = useState(localDay())
  const d = Date.parse(day),
    monday = d - ((new Date(d).getUTCDay() + 6) % 7) * 86400000
  const rows = data.income.filter(
    (r) =>
      range === 'Tất cả' ||
      (range === 'Ngày'
        ? r.day === day
        : range === 'Tháng'
          ? r.day.startsWith(day.slice(0, 7))
          : Date.parse(r.day) >= monday && Date.parse(r.day) < monday + 604800000),
  )
  const due = (r) => (r.holder === 'spa' ? Object.values(r.balances).reduce((n, x) => n + x, 0) : 0)
  const download = () => {
    const bytes = workbook([
      [
        'Mã đơn',
        'Ngày',
        'Dịch vụ',
        'Tiền dịch vụ',
        'Tip',
        'Hoa hồng KTV',
        'Phí nền tảng',
        'Phần của tiệm',
        'Tiệm đã nhận',
        'Bên thu',
        'Tiệm còn trả',
        'Tiệm còn nhận',
        'Đối soát',
      ],
      ...rows.map((r) => [
        r.booking,
        r.day,
        r.service,
        r.amount,
        r.tip,
        r.tech_amount - r.tip,
        r.platform,
        r.spa_amount,
        r.spa_amount-r.balances.spa,
        party[r.holder],
        due(r),
        r.balances.spa,
        r.settled_at ? localDay(r.settled_at) : 'Chưa tất toán',
      ]),
    ])
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    a.download = 'Doanh-thu-' + range + '-' + day + '.xlsx'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }
  return (
    <>
      <div className="filters">
        {['Ngày', 'Tuần', 'Tháng', 'Tất cả'].map((x) => (
          <button aria-pressed={x === range} key={x} onClick={() => choose(x)}>
            {x}
          </button>
        ))}
      </div>
      {range !== 'Tất cả' && (
        <label>
          Ngày trong kỳ báo cáo
          <input type="date" value={day} onChange={(e) => set(e.target.value || localDay())} />
        </label>
      )}
      <Metrics
        items={[
          [rows.length + ' đơn đã thu', money(sum(rows, 'amount'))],
          ['Phần của tiệm', money(sum(rows, 'spa_amount'))],
          ['Tiệm đã nhận',money(rows.reduce((sum,r)=>sum+r.spa_amount-r.balances.spa,0))],
          ['Hoa hồng KTV', money(sum(rows, 'tech_amount') - sum(rows, 'tip'))],
          ['Tiền tip', money(sum(rows, 'tip'))],
          ['Phí nền tảng', money(sum(rows, 'platform'))],
          ['Còn phải trả', money(rows.reduce((n, r) => n + due(r), 0))],
          ['Còn được nhận', money(rows.reduce((n, r) => n + r.balances.spa, 0))],
        ]}
      />
      <button className="primary" disabled={!rows.length} onClick={download}>
        <Download /> Xuất Excel
      </button>
      <h3>Phiếu thu & đối soát</h3>
      {!rows.length && <p>Kỳ này chưa có giao dịch.</p>}
      {rows.map((r) => (
        <Balance key={r.booking} r={r} />
      ))}
    </>
  )
}
function Ratings({ data, run }) {
  const [id, pick] = useState('')
  const all = data.income.flatMap((r) =>
    r.reviews.map((v) => ({ ...v, id: r.booking, day: r.day, service: r.service })),
  )
  const rows = all.filter((v) => !id || String(v.tech_id) === id)
  return (
    <>
      <Metrics
        items={[
          ['Điểm toàn tiệm', avg(all)],
          ['Lượt đánh giá', all.length],
          ['Khách quay lại · 30 ngày', data.returning + ' / ' + data.customers],
        ]}
      />
      <label>
        Lọc theo KTV
        <select value={id} onChange={(e) => pick(e.target.value)}>
          <option value="">Tất cả KTV</option>
          {[...new Map(all.map((v) => [v.tech_id, v.tech]))].map(([k, name]) => (
            <option key={k} value={k}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p>
        {rows.length} đánh giá · {avg(rows)}
      </p>
      {rows.map((v) => (
        <article key={v.id + ':' + v.tech_id}>
          <div className="line">
            <b>
              {v.tech} · {v.stars} ★
            </b>
            <small>{date(v.day)}</small>
          </div>
          <p>
            {v.service}
            {v.again != null && (v.again ? ' · Muốn đặt lại' : ' · Không đặt lại')}
          </p>
          {v.spaComment && <blockquote>{v.spaComment}</blockquote>}
          {v.reply ? (
            <p>Đã trả lời · {v.reply}</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const text = new FormData(e.currentTarget).get('reply')
                if (confirm('Gửi phản hồi này cho khách?'))
                  run({ action: 'reply', id: v.id, techId: v.tech_id, text })
              }}
            >
              <label>
                Phản hồi khách
                <textarea required name="reply" maxLength="500" />
              </label>
              <button>Gửi phản hồi</button>
            </form>
          )}
        </article>
      ))}
    </>
  )
}
const views = [Orders, Shop, Services, Staff, Revenue, Ratings]
function Portal() {
  const [target,focusOrder]=useLinkedOrder()
  const [ready, init] = useState(false),
    [data, set] = useState(),
    [busy, lock] = useState(false),
    [tab, go] = useState(0),
    [error, fail] = useState(''),
    [notice, say] = useState('')
  const sequence = useRef(0)
  async function load() {
    const n = ++sequence.current
    try {
      const d = await api()
      if (n === sequence.current) {
        set(d)
        fail('')
      }
    } catch (e) {
      if ([401, 403].includes(e.status)) {
        set(null)
        await signOutEmail()
      }
      throw e
    }
  }
  async function run(body) {
    if (busy) return false
    lock(true)
    say('')
    fail('')
    try {
      await api({ ...body, version: data.version, spaId: data.shop.id })
      say('Đã lưu thay đổi.')
      try {
        await load()
      } catch {
        fail('Đã lưu. Hãy tải lại để cập nhật dữ liệu.')
      }
      return true
    } catch (e) {
      if ([401, 403].includes(e.status)) await load().catch(() => {})
      fail(e.message)
      return false
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    auth.authStateReady().then(async () => {
      if (auth.currentUser?.emailVerified) await load().catch((e) => fail(e.message))
      init(true)
    })
  }, [])
  useEffect(() => {
    if (!data || busy || tab !== 0) return
    const tick = () => {
      if (!document.hidden) load().catch((e) => fail(e.message))
    }
    const timer = setInterval(tick, 60000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [!!data, tab, busy])
  useEffect(() => {
    const show = (e) => {
      if ((orderId(e.data?.booking)||e.data === 'open-appointments') && data) {
        focusOrder(orderId(e.data?.booking))
        go(0)
        load().catch((e) => fail(e.message))
      }
    }
    navigator.serviceWorker?.addEventListener('message', show)
    return () => navigator.serviceWorker?.removeEventListener('message', show)
  }, [!!data])
  if (!data)
    return (
      <main className="gate">
        <article>
          <img width="60" src="/admin-lotus-192.png" alt="" />
          <small>{brand}</small>
          <h1>Cổng đối tác</h1>
          {error && <p role="alert">{error}</p>}
          {ready ? <EmailForm partner done={load} /> : <p>Đang kết nối…</p>}
          <p>Chưa được cấp quyền? Liên hệ quản trị viên để liên kết email với tiệm.</p>
        </article>
      </main>
    )
  const View = views[tab]
  return (
    <div className="portal">
      <aside>
        <div className="brand">
          <img width="42" height="42" src="/admin-lotus-192.png" alt="" />
          <div>
            <small>CỔNG ĐỐI TÁC</small>
            <b>{data.shop.name}</b>
          </div>
        </div>
        <nav aria-label="Quản lý tiệm">
          {names.map((name, i) => {
            const Icon = icons[i]
            return (
              <button
                key={name}
                aria-current={tab === i ? 'page' : undefined}
                onClick={(e) => {
                  go(i)
                  say('')
                  fail('')
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                  window.scrollTo(0, 0)
                }}
              >
                <Icon />
                {name}
              </button>
            )
          })}
        </nav>
        <small>{data.email}</small>
      </aside>
      <main>
        <header>
          <div>
            <small>
              {data.area} · {data.shop.accepting === false ? 'Đã tạm ngừng' : 'Đang nhận lịch'}
            </small>
            <h1>{names[tab]}</h1>
          </div>
          <div className="actions">
            <button
              aria-label="Tải lại"
              disabled={busy}
              onClick={() => {
                say('')
                load().catch((e) => fail(e.message))
              }}
            >
              <RefreshCw />
            </button>
            <button
              aria-label="Đăng xuất"
              onClick={async () => {
                if (confirm('Đăng xuất khỏi cổng đối tác?')) {
                  await stopPhone(push).catch(() => {})
                  await signOutEmail()
                  location.reload()
                }
              }}
            >
              <LogOut />
            </button>
          </div>
        </header>
        {(error || notice) && (
          <div className="notice" role={error ? 'alert' : 'status'}>
            {error || notice}
            <button
              aria-label="Đóng"
              onClick={() => {
                say('')
                fail('')
              }}
            >
              ×
            </button>
          </div>
        )}
        <fieldset disabled={busy}>
          {tab===0&&target?<><LinkedOrder id={target} rows={data.orders} clear={()=>focusOrder('')}/>{data.orders.filter(b=>b.id===target).map(b=><Appointment key={b.id+':'+b.updated_at} b={b} run={run}/>)}</>:View ? (
            <View
              key={tab + '-' + data.shop.id + '-' + (tab === 0 ? '' : data.version)}
              data={data}
              run={run}
            />
          ) : (
            <article>
              <Phone admin call={push} />
            </article>
          )}
        </fieldset>
      </main>
    </div>
  )
}
createRoot(root).render(<Portal />)
