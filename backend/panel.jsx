import {Daily} from './Daily.jsx'
import {Mark,PortalLogin} from './Portal'
import {LinkedOrder,useLinkedOrder,orderId} from '../src/LinkedOrder'
import {checkConnection} from './connection.js'
import {ClubAdmin} from './ClubAdmin.jsx'
import { OwnerSettings } from './OwnerSettings.jsx'
import profitTemplate from './profit.html'
// The planner inherits the admin CSP. Keep both scripts and styles nonce-bound.
const profitDocument = profitTemplate.replaceAll('__NONCE__', document.currentScript?.nonce || '')
import { initialAdminView } from './admin-view.js'
import { reviewRows, summarize, ranking } from './review-stats.js'
import { TripMap } from '../src/TripMap'
import { Support } from '../src/Support.tsx'
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bell,
  MessageCircle,
  Flower2,
  CalendarDays,
  MapPinned,
  Store,
  Users,
  SlidersHorizontal,
  ChartColumn,
  Star,
  ListChecks,
  RefreshCw,
  Clock3,
  Trash2,
  Palette,
  Tag,
  Shield,
} from 'lucide-react'
import {Coverage} from './Planning.jsx'
import {copyService} from './TreatmentEditor.jsx'
import { Editor, fresh } from './editor.jsx'
import { Appearance } from './appearance.jsx'
import { PrivatePhoto } from './photos.jsx'
import { EmailForm } from '../src/EmailForm.tsx'
import { setupEmail, signOutEmail, tokenFor } from '../src/email.ts'
import { Phone, startPhone, stopPhone } from '../src/Phone.tsx'
startPhone(true)
const phoneApi = (body) => api('push', body)
const root = document.getElementById('root')
const auth = root.dataset.config
  ? setupEmail(JSON.parse(decodeURIComponent(root.dataset.config)), 'tn-admin')
  : null
import { areaDeletionBlock, serviceDeletionBlock } from './records.js'
const money = (n) => n.toLocaleString('vi-VN') + 'đ'
const localDate = (ms) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10)
const short = (s) => s.slice(0, 8).toUpperCase()
import { Operations } from './operations.jsx'
import { Promotions } from './promotions.jsx'
import { AccessPanel } from './access-panel.jsx'
import { AccountPanel } from './account-panel.jsx'
const names = {
  orders: 'Điều phối lịch hẹn',
  daily:'Trung tâm vận hành',
  appearance: 'Giao diện',
  calendar: 'Lịch làm việc',
  areas: 'Khu vực',
  spas: 'Spa',
  services: 'Dịch vụ',
  staff: 'Kỹ thuật viên',
  revenue: 'Doanh thu',
  reviews: 'Đánh giá',
  settings: 'Cấu hình chung',
  promotions: 'Khuyến mãi',
  profit: 'Tính lãi gói dịch vụ',
  ...(auth
    ? {
        phone: 'Cài app & thông báo',
        audit: 'Nhật ký quản trị',
        directory: 'Danh bạ khách hàng',
        costs: 'Chi phí và lợi nhuận',
        chat: 'Tin nhắn',
        access: 'Tài khoản phụ',
        accounts: 'Quản lý tài khoản',
      }
    : {}),
}
const icons = [
  ListChecks,
  ChartColumn,
  Palette,
  CalendarDays,
  MapPinned,
  Store,
  Flower2,
  Users,
  ChartColumn,
  Star,
  SlidersHorizontal,
  Tag,
  ChartColumn,
  Bell,
  Clock3,
  Users,
  ChartColumn,
  MessageCircle,
  Shield,
  Users,
]
const statusText = {
  pending: 'Chờ duyệt',
  confirmed: 'Đã xác nhận',
  cancelled: 'Đã hủy',
  declined: 'Đã từ chối',
  expired: 'Quá hạn',
  due: 'Chờ thu tiền',
  paid: 'Đã thu tiền',
}
const state = (b) =>
  b.paidAt
    ? 'paid'
    : b.status === 'pending' && b.start_at <= Date.now()
      ? 'expired'
      : b.status === 'confirmed' && b.end_at <= Date.now()
        ? 'due'
        : b.status
async function api(path, body) {
  if(body) checkConnection()
  const headers = {}
  if (auth) headers['X-FamilyBox-Session'] = await tokenFor()
  if (body) headers['Content-Type'] = 'application/json'
  const res = await fetch('/ops/' + path, {
    headers,
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  })
  const value = await res.json().catch(() => {
    throw new Error('Hãy đăng nhập lại.')
  })
  if (!res.ok) throw Object.assign(new Error(value.error || 'Không thể cập nhật.'),{status:res.status})
  return value
}
function SpaFlowRouting() {
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{let live=true;api('spaflow-routing').then(d=>{if(live)setData(d)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[])
  async function assign(id,spaId){
    setBusy(true);setError('')
    try{await api('spaflow-routing',{id,spaId});setData(await api('spaflow-routing'))}
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section><h2>Phân bổ đơn tại nhà cho SpaFlow</h2>
    <p>Chọn tiệm nhận đơn trước khi dịch vụ bắt đầu. Tiệm đã liên kết sẽ nhận đơn trong SpaFlow.</p>
    {error&&<p role="alert">{error}</p>}
    {data?.bookings.map(b=><div key={b.id}><span>{b.name} · {b.day} {b.hour}</span> <select aria-label={'Tiệm nhận đơn '+b.name} disabled={busy} value={b.spaId??''} onChange={e=>assign(b.id,e.target.value===''?null:Number(e.target.value))}>
      <option value="">Chưa phân bổ</option>{data.spas.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
    </select></div>)}
  </section>
}
function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([k, v]) => (
        <div className="metric" key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
}
const holders = { tech: 'Kỹ thuật viên', spa: 'Spa', platform: 'Nền tảng' }
import { allocations, techKey, overdue, outstanding, parties } from './settlements.js'
const debt = (r) => r.allocated ? r.balance : Object.keys(parties).reduce((sum, p) => sum + outstanding(r, p), 0)
function Audit() {
  const [data, show] = useState(null)
  useEffect(() => {
    api('audit')
      .then(show)
      .catch(() => show({ error: true }))
  }, [])
  if (!data || data.error) return <p>{data ? 'Không tải được nhật ký.' : 'Đang tải…'}</p>
  return (
    <>
      <p className="note">
        {data.ready
          ? 'Đã cấu hình Resend'
          : 'Email lịch hẹn đang tắt. Cần cấu hình RESEND_API_KEY và RESEND_FROM trong Firebase Functions.'}
      </p>
      <p>200 thao tác gần nhất trong 30 ngày · giờ Việt Nam</p>
      {data.logs.map((x, i) => (
        <article key={i}>
          <b>
            {x.event} · {short(x.ref)}
          </b>
          <p>
            {new Date(x.at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} · {x.actor}
          </p>
        </article>
      ))}
    </>
  )
}
function Assign({ c, v, busy, action }) {
  const [ids, set] = useState(() => c.staff.filter((t) => t.spas.includes(v.id)).map((t) => t.id))
  const available = c.staff.filter(
    (t) =>
      t.active &&
      t.spas.includes(v.id) &&
      t.areas.includes(v.area) &&
      t.services.some((id) => v.services.includes(id)),
  )
  return (
    <details>
      <summary>
        {available.length
          ? available.length + ' KTV phù hợp · Phân công'
          : 'Chưa có KTV phù hợp · Phân công ngay'}
      </summary>
      <p>
        Chọn người phục vụ tại tiệm. Khi lưu, khu vực của tiệm được thêm vào hồ sơ người được chọn.
        KTV nhận tại nhà cũng có thể nhận đơn tại khu vực đó.
      </p>
      {c.staff.map((t) => (
        <label className="check" key={t.id}>
          <input
            type="checkbox"
            checked={ids.includes(t.id)}
            onChange={(e) =>
              set(e.target.checked ? [...ids, t.id] : ids.filter((id) => id !== t.id))
            }
          />
          {t.name}
          {!t.active
            ? ' · tạm ngừng'
            : !t.services.some((id) => v.services.includes(id))
              ? ' · thiếu kỹ năng phù hợp'
              : ''}
        </label>
      ))}
      <button
        disabled={busy}
        onClick={() =>
          action('config', {
            ...c,
            staff: c.staff.map((t) => ({
              ...t,
              spas: ids.includes(t.id)
                ? [...new Set([...t.spas, v.id])]
                : t.spas.filter((id) => id !== v.id),
              areas: ids.includes(t.id) ? [...new Set([...t.areas, v.area])] : t.areas,
            })),
          })
        }
      >
        Lưu phân công
      </button>
    </details>
  )
}
function Card({ owner,b, c, action, busy }) {
  const holder = 'platform'
  const [tip, setTip] = useState(0)
  const options = b.options || []
  const [picked, select] = useState(null)
  const identify = (x) => String(x.techId) + '/' + String(x.spaId)
  const o =
    picked == null
      ? (options.find((x) => x.techId === (b.requestedTech??(b.requestedTech===null?null:b.preferred))) ?? options[0])
      : options.find((x) => identify(x) === picked)
  const status = state(b)
  const time = b.day.split('-').reverse().join('/')
  const manualTech = o?.techId == null
  const manualSpa = b.mode === 'spa' && o?.spaId == null
  return (
    <article>
      <div className="spread">
        <div className="meta">
          #{short(b.id)} · {time}
        </div>
        <span className={'badge ' + (['pending', 'due'].includes(status) ? 'wait' : '')}>
          {statusText[status]}
        </span>
      </div>
      <h2>
        {b.hour} · {b.label} · {b.duration} phút{(b.groupSize ?? 1) > 1 ? ` · nhóm ${b.groupSize} khách` : ''}
      </h2>
      {b.status === 'confirmed' && b.progress && !['offered', 'finished'].includes(b.progress) && (
        <TripMap request={() => api('trip/' + b.id)} />
      )}
      {owner && b.status==='confirmed' && !b.paidAt && (b.groupAssignments?.length ? b.groupAssignments : [{techId:b.techId,name:b.technician}]).map(x=>
        (x.techId===b.techId?b.progress:b.teamProgress?.[x.techId]?.stage)==='arrived' &&
        <button key={x.techId} className="alt" disabled={busy} onClick={()=>{
          const reason=prompt('Chỉ dùng khi khách đã đồng ý nhưng không lấy được mã. Nhập lý do để ghi nhật ký (5–180 ký tự).')
          if(reason) action('start-exception',{id:b.id,revision:b.updated_at,techId:x.techId,reason})
        }}>Bắt đầu ngoại lệ · {x.name}</button>)}
      {b.groupAssignments?.length > 1 && <ul>{b.groupAssignments.map((x,i) => {
        const stage = b.paidAt ? 'finished' : i ? b.teamProgress?.[x.techId]?.stage : b.progress
        return <li key={x.techId}>{x.name} · {({accepted:'Đã nhận',travel:'Đang đi',arrived:'Đã đến',started:'Đang làm',finished:'Hoàn thành'})[stage] || 'Chờ nhận'}</li>
      })}</ul>}
      {b.progress && !(b.groupAssignments?.length > 1) && (
        <p className="note">
          {
            {
              offered: 'Chờ KTV nhận',
              accepted: 'Đã nhận ca',
              travel: 'Đang di chuyển',
              arrived: 'Đã đến',
              started: 'Đang thực hiện',
              finished: !b.paidAt ? 'Hoàn thành · Chờ chủ nền tảng thu' : 'Hoàn thành',
              refused: 'Cần phân lại',
            }[b.progress]
          }
          {b.refusal && ' · ' + b.refusal.name + ' từ chối vì ' + b.refusal.reason}
        </p>
      )}
      {b.change && b.change.expiresAt > Date.now() && b.start_at > Date.now() && ['pending', 'confirmed'].includes(b.status) && (
        <section className="note">
          <b>
            Xin đổi sang {b.change.hour} · {b.change.day}
          </b>
          <p>
            Giữ giờ mới đến {new Date(b.change.expiresAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.
            Đơn chờ duyệt vẫn cần xác nhận riêng.
          </p>
          <div className="row">
            {[true, false].map((approve) => (
              <button
                key={String(approve)}
                disabled={busy}
                onClick={() => action(b.id + '/move', { approve, ref: b.change.ref })}
              >
                {approve ? 'Duyệt đổi giờ' : 'Giữ giờ cũ'}
              </button>
            ))}
          </div>
        </section>
      )}
      {b.change && b.change.expiresAt <= Date.now() && (
        <p className="note">Thời gian giữ giờ mới đã hết; lịch cũ vẫn được giữ.</p>
      )}
      {b.terms && (
        <small>
          Đã đồng ý điều khoản {b.terms} · {localDate(b.acceptedAt)}
        </small>
      )}
      <p>
        {b.mode === 'home' ? 'Tại nhà' : 'Tại spa'} · {b.area} · <b>{money(b.price)}</b>
        {b.returnFee != null && <strong> · Đặt lại cùng tiệm · Phí {b.returnFee}%</strong>}
      </p>
      <p>
        <b>{b.name}</b> · <a href={'tel:' + b.phone}>{b.phone}</a>
      </p>
      <p>
        {b.address || b.venue || b.requestedVenue || 'Cần chọn tiệm'}{' '}
        {b.lat != null && (
          <a
            target="_blank"
            rel="noreferrer"
            href={
              'https://www.openstreetmap.org/?mlat=' +
              b.lat +
              '&mlon=' +
              b.lng +
              '#map=18/' +
              b.lat +
              '/' +
              b.lng
            }
          >
            Xem ghim
          </a>
        )}
      </p>
      {b.technician && <p>Kỹ thuật viên · {b.technician}</p>}
      {(b.groupAssignments || b.groupTechs)?.length > 1 && (
        <p className="note">
          Kỹ thuật viên nhóm: {(b.groupAssignments || b.groupTechs).map((member) => member.name).filter(Boolean).join(', ')}
        </p>
      )}
      {status === 'pending' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            if (
              confirm(
                'Bạn đã kiểm tra địa chỉ thuộc khu vực phục vụ, xác minh ca làm, giá và liên hệ khách?',
              )
            )
              action(b.id, {
                status: 'confirmed',
                techId: o.techId,
                spaId: o.spaId,
                technician: data.get('technician'),
                venue: data.get('venue'),
              })
          }}
        >
          {b.suggested && <p className="note">Gợi ý khi đặt · {b.suggested}</p>}
          {o?.score!=null&&<p>Điểm phù hợp {o.score}/100 · {o.name}</p>}
          {!o ? (
            <p className="note">
              Không còn ca phù hợp. Kiểm tra lịch làm việc và số phòng trước khi duyệt.
            </p>
          ) : (
            <>
              {(!manualTech || o.spaId != null) && (
                <label>
                  {b.mode === 'home' && b.lat != null
                    ? 'Ca phù hợp theo khoảng cách'
                    : 'Chọn ca phù hợp'}
                  <select value={identify(o)} onChange={(e) => select(e.target.value)}>
                    {options.map((x, i) => (
                      <option value={identify(x)} key={i}>
                        {[
                          x.name,
                          c.spas[x.spaId]?.name,
                          x.km == null ? '' : x.km.toFixed(1) + ' km đường thẳng',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {manualTech && (
                <label>
                  Kỹ thuật viên
                  <input name="technician" required minLength={2} maxLength={90} />
                </label>
              )}
              {manualSpa && (
                <label>
                  Tên và địa chỉ spa
                  <input name="venue" required minLength={8} maxLength={200} />
                </label>
              )}
            </>
          )}
          <div className="actions">
            <button disabled={busy || !o}>Duyệt lịch</button>
            <button
              className="red"
              type="button"
              disabled={busy}
              onClick={() => confirm('Từ chối đơn này?') && action(b.id, { status: 'declined' })}
            >
              Từ chối
            </button>
          </div>
        </form>
      )}
      {owner && status === 'due' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (
              confirm(
                'Xác nhận chủ nền tảng đã nhận ' +
                  money(b.price + tip-(b.redemption?.amount??0)) +
                  ' cho đơn #' +
                  short(b.id) +
                  '?',
              )
            )
              action(b.id + '/collect', { tip, amount: b.price, holder, prepaid:b.redemption?.amount??0 })
          }}
        >
          <div className="row">
            {b.redemption&&<strong>Đã trả trước {money(b.redemption.amount)} · {b.redemption.name}</strong>}
            <p>Chủ nền tảng thu phần còn lại và tip. Chỉ xác nhận khi đã nhận đủ.</p>
            <label>
              Tip cho kỹ thuật viên (đồng)
              <input
                type="number"
                min={0}
                max={100000000}
                value={tip}
                onChange={(e) => setTip(+e.target.value)}
              />
            </label>
            <button disabled={busy}>Đã thu {money(b.price + tip-(b.redemption?.amount??0))}</button>
          </div>
        </form>
      )}
      {['due', 'confirmed'].includes(status) && (
        <div className="row">
          <button
            className="red"
            type="button"
            disabled={busy}
            onClick={() =>
              confirm('Hủy đơn này và giải phóng lịch? Hãy thông báo cho khách trước.') &&
              action(b.id + '/cancel', {})
            }
          >
            {status === 'due' ? 'Không thực hiện dịch vụ' : 'Hủy lịch đã duyệt'}
          </button>
        </div>
      )}
    </article>
  )
}
function Orders({ owner,rows, c, action, busy }) {
  const [filter, setFilter] = useState('open'),
    [text, setText] = useState(''),
    [day, setDay] = useState('')
  const now = Date.now()
  const today = localDate(now)
  const buckets = {
    pendingToday: ['Chờ duyệt', b => state(b) === 'pending'],
    unaccepted: ['KTV chưa nhận', b => b.status === 'confirmed' && !b.paidAt && (['offered','refused'].includes(b.progress) || b.groupAssignments?.slice(1).some(x => !b.teamProgress?.[x.techId]?.stage))],
    starting: ['Trong 60 phút tới', b => b.status === 'confirmed' && b.start_at >= now && b.start_at <= now + 3600000],
    uncollected: ['Chờ thu tiền', b => !b.paidAt && (state(b) === 'due' || b.progress === 'finished')],
  }
  const list = rows
    .filter(
      (b) =>
        ((buckets[filter] && b.day === today && buckets[filter][1](b)) || filter === 'all' ||
          (filter === 'open'
            ? ['pending', 'confirmed', 'due'].includes(state(b))
            : state(b) === filter)) &&
        (!day || b.day === day) &&
        [b.name, b.phone, b.technician, b.venue, b.area, b.id]
          .join(' ')
          .toLowerCase()
          .includes(text.toLowerCase()),
    )
    .sort((a, b) => ['pendingToday', 'pending'].includes(filter)
      ? (a.created_at ?? a.start_at) - (b.created_at ?? b.start_at)
      : a.start_at - b.start_at)
  const count = (k) => rows.filter((b) => state(b) === k).length
  return (
    <>
      <h2>Ca hôm nay</h2>
      <div className="metrics">
        {Object.entries(buckets).map(([key, [title, matches]]) => (
          <button key={key} className="alt" aria-pressed={filter === key}
            onClick={() => { setFilter(key); setDay(''); setText('') }}>
            {title} · {rows.filter(b => b.day === today && matches(b)).length}
          </button>
        ))}
      </div>
      <Metrics
        items={['pending', 'confirmed', 'due', 'paid'].map((k) => [statusText[k], count(k)])}
      />
      <div className="row filters">
        <select aria-label="Trạng thái" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {Object.entries(buckets).map(([key, [title]]) => <option value={key} key={key}>Hôm nay · {title}</option>)}
          <option value="open">Cần theo dõi</option>
          <option value="all">Tất cả trạng thái</option>
          {Object.entries(statusText).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Ngày hẹn"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
        <input
          type="search"
          placeholder="Tên, điện thoại, mã đơn"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {list.map((b) => (
        <div key={b.id}>
          {state(b) === 'pending' && b.created_at && <small>Đã chờ {Math.max(0, Math.floor((now - b.created_at) / 60000))} phút · {now - b.created_at >= 900000 ? 'Ưu tiên liên hệ khách' : 'Chờ điều phối'}</small>}
          <Card owner={owner} {...{ b, c, action, busy }} />
        </div>
      ))}
      {!list.length && <Blank text="Chưa có đơn phù hợp" />}
    </>
  )
}
function Blank({ text }) {
  return (
    <article className="blank">
      <CalendarDays />
      <h2>{text}</h2>
    </article>
  )
}
function Calendar({ rows, c, edit }) {
  const [day, setDay] = useState(localDate(Date.now()))
  const weekday = new Date(day + 'T00:00Z').getUTCDay()
  return (
    <>
      <div className="row filters">
        <label>
          Ngày làm việc
          <input
            type="date"
            value={day}
            onChange={(e) => {
              if (e.target.value) setDay(e.target.value)
            }}
          />
        </label>
      </div>
      <p className="note">
        Lịch theo giờ Việt Nam. Chọn Sửa ca để đổi lịch tuần, thêm ngày nghỉ hoặc ca riêng. Đổi ca
        không hủy đơn đã duyệt.
      </p>
      {c.staff.map((t) => {
        const shifts = t.shifts.filter((s) => s.day === day),
          list = rows.filter(
            (b) =>
              b.day === day &&
              b.status === 'confirmed' &&
              (b.techId === t.id || (b.techId == null && b.technician === t.name)),
          )
        const hours =
          !t.active || t.off.includes(day)
            ? []
            : shifts.length
              ? shifts
              : t.week.includes(weekday)
                ? [t]
                : []
        return (
          <article key={t.id}>
            <div className="spread">
              <h2>{t.name}</h2>
              <button className="alt" onClick={() => edit(t)}>
                Sửa ca
              </button>
            </div>
            <p>{hours.map((s) => s.open + ' – ' + s.close).join(' · ') || 'Nghỉ'}</p>
            {list.length ? (
              list
                .sort((a, b) => a.start_at - b.start_at)
                .map((b) => (
                  <p key={b.id}>
                    <b>{b.hour}</b> · {b.label} · {b.duration} phút · {b.venue || b.area}
                  </p>
                ))
            ) : (
              <small>Chưa có lịch đã duyệt</small>
            )}
          </article>
        )
      })}
      {!c.staff.length && <Blank text="Thêm kỹ thuật viên để xếp ca" />}
    </>
  )
}
function download(rows, month, brand) {
  const csv = [
    [
      'Ngày thu',
      'Mã đơn',
      'Dịch vụ',
      'Khu vực',
      'Kỹ thuật viên', 'Mã KTV', 'Phân bổ nhóm',
      'Tiệm',
      'Dịch vụ (đ)',
      'Đã dùng từ gói hoặc thẻ',
      'Giá bán gói phân bổ',
      'Thu thêm gồm tip',
      'Tip',
      'KTV gồm tip',
      'Spa',
      brand,
      'Người thu',
      'Còn chuyển (dòng nhóm chỉ tính phần KTV)',
      'Hạn đối soát',
      'Ngày đối soát',
      'Đã đối soát',
    ],
    ...rows.map((r) => [
      r.day,
      r.booking,
      r.service,
      r.area,
      r.tech, r.tech_id, r.allocated?'Có':'',
      r.venue,
      r.amount,
      r.prepaid??0,
      r.prepaidCost??0,
      r.amount+r.tip-(r.prepaid??0),
      r.tip,
      r.tech_amount,
      r.spa_amount,
      r.platform,
      holders[r.holder] || 'Chưa rõ',
      r.settled_at ? 0 : r.holder ? debt(r) : '',
      r.due ? localDate(r.due) : '',
      r.settled_at ? localDate(r.settled_at) : '',
      r.settled_at ? 'Có' : 'Chưa',
    ]),
  ]
  const data = csv
    .map((row) =>
      row
        .map((x) => {
          let s = String(x ?? '')
          if (/^\s*[=+@-]/.test(s)) s = "'" + s
          return '"' + s.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF' + data], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = brand.replace(/[^\p{L}\d -]/gu, '') + '-' + month + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function QualityReport({rows}) {
  const [lowOnly, setLowOnly] = useState(false)
  const data = summarize(rows)
  const labels = {skill:'Tay nghề',attitude:'Thái độ',punctuality:'Đúng giờ',hygiene:'Vệ sinh'}
  const list = rows.filter(r=>!lowOnly || r.stars<=3)
    .sort((a,b)=>(b.reviewed_at||0)-(a.reviewed_at||0))
  return <>
    <Metrics items={[
      ['Đánh giá', data.count],
      ['Trung bình', data.rating ? data.rating.toFixed(1)+' / 5':'—'],
      ['Hài lòng',data.satisfied],
      ['Muốn đặt lại',data.again],
      ['Từ 3 sao trở xuống',data.low],
    ]}/>
    <h2>Xếp hạng KTV theo tháng thu tiền</h2>
    <p>Hài lòng tính theo lượt 4–5 sao. Tỷ lệ đặt lại dựa trên {data.answers} câu trả lời. Xếp theo điểm trung bình, sau đó theo số lượt.</p>
    {!!rows.length && <div className="scroll"><table>
      <thead><tr><th>Kỹ thuật viên</th><th>Điểm / 5</th><th>Lượt</th><th>Hài lòng</th><th>Muốn đặt lại</th>
        {Object.values(labels).map(label=><th key={label}>{label}</th>)}</tr></thead>
      <tbody>{ranking(rows).map((r,i)=><tr key={r.id}>
        <td>{i+1}. {r.name || 'Chưa rõ KTV'}</td><td>{r.rating.toFixed(1)}</td><td>{r.count}</td>
        <td>{r.satisfied}</td><td>{r.again} ({r.answers})</td>
        {Object.keys(labels).map(k=><td key={k}>{r.scores[k]?.toFixed(1) ?? '—'}</td>)}
      </tr>)}</tbody>
    </table></div>}
    <button className="alt" aria-pressed={lowOnly} onClick={()=>setLowOnly(!lowOnly)}>
      {lowOnly?'Xem tất cả đánh giá':'Cần xem xét · '+data.low+' đánh giá từ 1–3 sao'}
    </button>
    {!list.length && <p>Chưa có đánh giá phù hợp.</p>}
    {list.map(r=><article key={r.booking+':'+r.tech_id}>
      {r.stars<=3 && <strong role="status">⚠ Cần xem xét · </strong>}
      <b>{'★'.repeat(r.stars)} · {r.tech}</b>
      <p>{Object.entries(labels).filter(([k])=>r.scores?.[k]).map(([k,label])=>label+' '+r.scores[k]+'/5').join(' · ')}</p>
      {typeof r.again==='boolean' && <small>Muốn đặt lại · {r.again?'Có':'Không'}</small>}
      <p>{r.comment || 'Không có nhận xét'}</p>
      <small>{r.service} · {r.day} · #{short(r.booking)}</small>
    </article>)}
  </>
}

function Report({ records, month, setMonth, reviews, action, busy, brand }) {
  const [tech, T] = useState(''),
    [spa, S] = useState('')
  const source = reviews ? reviewRows(records) : records
  const people = reviews ? source : source.flatMap(allocations)
  const options = new Map(people.filter(r=>r.tech).map(r=>[techKey(r),r]))
  const rows = (tech ? people : source).filter(
    (r) => (!tech || techKey(r) === tech) && (!spa || r.venue === spa) && (!reviews || r.stars),
  )
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0)
  const unique = (k) =>
    [...new Set(source.map((r) => r[k]).filter(Boolean))].map((s) => <option key={s}>{s}</option>)
  return (
    <>
      <div className="row filters">
        <input
          aria-label="Tháng thu"
          type="month"
          value={month}
          onChange={(e) => {
            if (e.target.value) {
              setMonth(e.target.value)
              T('')
              S('')
            }
          }}
        />
        <select aria-label="Kỹ thuật viên" value={tech} onChange={(e) => T(e.target.value)}>
          <option value="">Tất cả kỹ thuật viên</option>
          {Array.from(options,([k,r])=><option key={k} value={k}>{r.tech}{r.tech_id!=null?' · #'+r.tech_id:''}</option>)}
        </select>
        <select aria-label="Tiệm" value={spa} onChange={(e) => S(e.target.value)}>
          <option value="">Tất cả tiệm</option>
          {unique('venue')}
        </select>
        {!reviews && (
          <button
            className="alt"
            disabled={!rows.length}
            onClick={() => download(rows.flatMap(allocations), month, brand)}
          >
            Xuất CSV
          </button>
        )}
      </div>
      {reviews ? (
        <QualityReport rows={rows}/>
      ) : (
        <>
          <p className="note">
            Theo ngày thu tiền tại Việt Nam. Phần {brand} chưa trừ chi phí. Đối soát là ghi nhận nội
            bộ, không chuyển tiền. Khi lọc KTV hoặc xuất CSV, phiếu nhóm chia theo từng người. Chọn đúng người nhận khi ghi khoản trả KTV. Bỏ lọc để đối soát toàn phiếu.
          </p>
          <Metrics
            items={[
              ['Tổng thu trực tiếp', money(sum('amount') + sum('tip')-rows.reduce((n,r)=>n+(r.prepaid??0),0))],
              ['Dịch vụ', money(sum('amount'))],
              ['Tiền tip', money(sum('tip'))],
              ['KTV gồm tip', money(sum('tech_amount'))],
              ['Spa', money(sum('spa_amount'))],
              ['Đã dùng từ gói và thẻ',money(rows.reduce((n,r)=>n+(r.prepaid??0),0))],
              [brand+' sau chênh lệch gói',money(rows.reduce((n,r)=>n+r.platform+(r.prepaidCost??0)-(r.prepaid??0),0))],
            ]}
          />
          <h2>
            {auth && (
              <>
                {tech?'Còn chuyển (đơn nhóm chỉ tính phần KTV)':'Còn phải chuyển'}{' '}
                {money(rows.filter((r) => !r.settled_at).reduce((n, r) => n + debt(r), 0))} · chỉ
                tính phiếu có người thu.{' '}
              </>
            )}
            {rows.length} phiếu thu · {rows.filter((r) => !r.settled_at).length} chưa đối soát
          </h2>
          {rows.map((r) => (
            <article key={r.booking}>
              <div className="spread">
                <b>
                  {r.day} · #{short(r.booking)}
                </b>
                <strong>{money(r.amount + r.tip)}</strong>
              </div>
              <p>
                {r.service} · {r.venue || r.area}
                {r.returnFee != null && <b> · Đặt lại · Phí {r.returnFee}%</b>}
              </p>
              <small>
                {r.splits?.length ? r.splits.map(x => x.name + " nhận " + money(x.commission + x.tip) + " (tip " + money(x.tip) + ")").join(" · ") : r.tech + " nhận " + money(r.tech_amount)} · Spa {money(r.spa_amount)} · {brand}{' '}
                {money(r.platform)}
              </small>
              {auth && !r.allocated && !r.settled_at && debt(r) > 0 && (
                <details>
                  <summary>Ghi nhận chuyển từng phần</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const f = new FormData(e.currentTarget)
                      if (confirm('Ghi nhận khoản tiền thực tế đã chuyển?'))
                        action(r.booking + '/settle', {
                          party: String(f.get('party')).split(':')[0],
                          techId: String(f.get('party')).includes(':') ? Number(String(f.get('party')).split(':')[1]) : undefined,
                          amount: Number(f.get('amount')),
                          reference: f.get('reference'),
                        })
                    }}
                  >
                    <label>
                      Bên nhận
                      <select name="party">
                        {r.centralized && r.splits?.length>0 && allocations(r).filter(x=>x.balance>0).map(x=>
                          <option key={x.tech_id} value={'tech:'+x.tech_id}>{x.tech} · #{x.tech_id} · còn {money(x.balance)}</option>)}
                        {Object.keys(parties)
                          .filter((p) => outstanding(r, p) > 0 && !(p==='tech' && r.centralized && r.splits?.length))
                          .map((p) => (
                            <option key={p} value={p}>
                              {holders[p]} · còn {money(outstanding(r, p))}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Số tiền đã chuyển
                      <input name="amount" type="number" required min="1" max={debt(r)} />
                    </label>
                    <label>
                      Chứng từ
                      <input name="reference" required minLength={2} maxLength={100} />
                    </label>
                    <button disabled={busy}>Lưu khoản chuyển</button>
                  </form>
                </details>
              )}
              {!r.allocated && r.transfers?.map((t) => (
                <p key={t.reference}>
                  {localDate(t.at)} · {holders[r.holder]} → {holders[t.party]} {t.techId!=null && r.splits?.find(x=>x.techId===t.techId)?.name} · {money(t.amount)} ·{' '}
                  {t.reference}
                </p>
              ))}
              {r.allocated ? <p>Còn trả KTV {money(r.balance)} {r.balance>0 && r.due<Date.now()?'· Quá hạn':''}</p> : <div className="row">
                {auth && (
                  <p>
                    {r.holder
                      ? holders[r.holder] +
                        ' thu · ' +
                        (r.settled_at ? 'Đã chuyển ' : 'Cần chuyển cho các bên còn lại ') +
                        money(r.settled_at ? r.amount + r.tip - r[parties[r.holder]] : debt(r)) +
                        ' · ' +
                        (overdue(r,Date.now()) ? 'Quá hạn ' : 'Hạn ') +
                        localDate(r.due)
                      : 'Phiếu cũ chưa ghi người thu'}
                  </p>
                )}
                {r.settled_at ? (
                  <span className="badge">Đã đối soát · {localDate(r.settled_at)}</span>
                ) : r.centralized ? <small>Ghi từng khoản đã trả để tất toán.</small> : (
                  <button
                    disabled={busy}
                    onClick={() =>
                      confirm('Xác nhận đã đối soát với các bên?') &&
                      action(r.booking + '/settle', {})
                    }
                  >
                    Đánh dấu đã đối soát
                  </button>
                )}
              </div>}
            </article>
          ))}
        </>
      )}
      {!rows.length && <Blank text="Chưa có dữ liệu trong tháng này" />}
    </>
  )
}
function DeleteDialog({ c, type, item, busy, close, remove }) {
  const ref = useRef(null)
  const area = type === 'areas'
  const service = type === 'services'
  const block = area ? areaDeletionBlock(c, item.id) : service && serviceDeletionBlock(c, item.id)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="delete-heading"
      aria-describedby="delete-details"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
    >
      <h2 id="delete-heading">
        {block ? 'Chưa thể xóa' : 'Xóa'} {names[type].toLowerCase()} “{item.name}”{block ? '' : '?'}
      </h2>
      <div id="delete-details">
        {block ? (
          <p>{block}</p>
        ) : (
          <>
            <p>
              {area
                ? 'Khu vực sẽ bị xóa khỏi danh sách phục vụ.'
                : type === 'spas'
                  ? 'Spa sẽ bị gỡ khỏi danh sách đặt lịch. Quyền đối tác của spa sẽ được thu hồi.'
                : service
                  ? 'Dịch vụ, ảnh và giá riêng sẽ được gỡ khỏi bảng giá, các spa và hồ sơ kỹ thuật viên.'
                  : 'Hồ sơ và ca làm của kỹ thuật viên sẽ bị xóa.'}{' '}
              Lịch hẹn cũ, đánh giá và doanh thu vẫn được giữ lại.
            </p>
            {type === 'staff' && c.staff.length === 1 && (
              <p className="note">
                Đây là kỹ thuật viên cuối cùng. Khi có đơn mới, bạn sẽ cần nhập tên người phục vụ
                lúc duyệt.
              </p>
            )}
            <small>
              Thao tác này không thể hoàn tác. Nếu chỉ nghỉ tạm thời, hãy bỏ chọn “Đang hoạt động”
              khi chỉnh sửa.
            </small>
          </>
        )}
      </div>
      <div className="actions">
        <button type="button" className="alt" disabled={busy} onClick={close}>
          {block ? 'Đóng' : 'Hủy'}
        </button>
        {!block && (
          <button type="button" className="delete" disabled={busy} onClick={remove}>
            <Trash2 size={17} />
            {busy ? 'Đang xóa…' : 'Xác nhận xóa'}
          </button>
        )}
      </div>
    </dialog>
  )
}
function Panel() {
  const [view, go] = useState(() => initialAdminView(location.search, names)),
    [c, config] = useState(null),
    [rows, orders] = useState([]),
    [records, report] = useState([])
  const [month, setMonth] = useState(localDate(Date.now()).slice(0, 7))
  const [access, setAccess] = useState(auth ? null : { role: 'owner' })
  const [draft, edit] = useState(null),
    [deleting, setDeleting] = useState(null),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [note, tell] = useState(''),
    [refresh, reload] = useState(0)
  const type = view === 'calendar' ? 'staff' : view
  const [target,focusOrder]=useLinkedOrder()
  const editing = draft !== null
  useEffect(() => {
    if (c?.brand) document.title = c.brand + ' · Quản trị'
  }, [c?.brand])
  useEffect(() => {
    const update = (e) => {
      if ((orderId(e.data?.booking)||['open-appointments','open-reviews'].includes(e.data)) && !editing && !busy) {
        focusOrder(orderId(e.data?.booking))
        navigate(e.data === 'open-reviews' ? 'reviews' : 'orders')
        reload((n) => n + 1)
      }
    }
    navigator.serviceWorker?.addEventListener('message', update)
    return () => navigator.serviceWorker?.removeEventListener('message', update)
  }, [editing, busy])
  function navigate(k) {
    if (busy || (editing && !confirm('Bỏ các thay đổi chưa lưu?'))) return
    go(k)
    window.history.replaceState(null, '', k === 'orders' ? '/admin' : '/admin?view=' + k)
    edit(null)
    tell('')
    fail('')
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    let ignore = false
    lock(true)
    fail('')
    report([])
    Promise.all([
      auth ? api('identity') : Promise.resolve({ role: 'owner' }),
      api('config'),
      api('orders'),
    ])
      .then(async ([identity, data, b]) => {
        const r = identity.role === 'owner' ? await api('report?month=' + month) : []
        if (!ignore) {
          setAccess(identity)
          config(data)
          orders(b)
          report(r)
          if (identity.role !== 'owner' && view !== 'orders') {
            go('orders')
            window.history.replaceState(null, '', '/admin')
          }
        }
      })
      .catch((e) => {
        if (!ignore) fail(e.message)
      })
      .finally(() => {
        if (!ignore) lock(false)
      })
    return () => {
      ignore = true
    }
  }, [month, refresh])
  async function action(path, body) {
    if (busy) return
    lock(true)
    fail('')
    tell('')
    try {
      const result = await api(path, body)
      if (path === 'config' || path === 'config/delete') {
        config(result)
        edit(null)
        if(view==='appearance'){
          try { localStorage.setItem('tn:appearance',String(result.version)) } catch { /* Refresh on focus remains available. */ }
        }
      }
      tell(
        path === 'config/delete'
          ? 'Đã xóa ' + names[type].toLowerCase() + ' “' + deleting.name + '”.'
          : view === 'appearance'
            ? 'Đã cập nhật giao diện website.'
            : 'Đã lưu thay đổi.',
      )
      reload((n) => n + 1)
    } catch (e) {
      fail(e.message)
      lock(false)
    }
    setDeleting(null)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (editing || busy || !['orders', 'calendar'].includes(view)) return
    let alive = true
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible' || document.activeElement?.closest('form')) return
      try {
        const next = await api('orders')
        if (alive) orders(next)
      } catch {
        if (alive) fail('Chưa cập nhật được lịch. Hãy tải lại.')
      }
    }, 20000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [view, editing, busy])
  const setting = view === 'settings'
  const alerts = reviewRows(records).filter(r=>r.stars<=3).length
  const navNames = access?.role === 'owner' ? (alerts ? {...names, reviews: names.reviews+' · ⚠ '+alerts} : names) : access ? { orders: names.orders } : {}
  const items = Array.isArray(c?.[view]) ? c[view].filter(x => !x.deleted) : null
  const areaNames = new Map(c?.areas.map((a) => [a.id, a.name]))
  const start = (v) => {
    edit(type === 'areas' ? { ...v, city: c.city } : v)
    fail('')
    tell('')
    window.scrollTo(0, 0)
  }
  function save(v) {
    if (setting) return action('config', v)
    const { city = c.city, ...item } = v
    if(type==='services')return action('config',{version:c.version,serviceOnly:true,item})
    const list = [...c[type]]
    const index = list.findIndex((entry) => entry.id === v.id)
    if (index === -1) list.push(item)
    else list[index] = item
    action('config', { ...c, city, [type]: list })
  }
  return (
    <>
      <aside>
        <div className="brand">
          <Mark/>
          <span>{c?.brand || 'TN Spa & Beauty'}</span>
        </div>
        <label className="section-picker">
          Chuyên mục quản trị
          <select aria-label="Chuyên mục quản trị" value={view} onChange={(event) => navigate(event.target.value)}>
            {Object.entries(navNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <nav aria-label="Chuyên mục quản trị">
          {Object.keys(navNames).map((k) => {
            const Icon = icons[Object.keys(names).indexOf(k)]
            return (
              <button key={k} aria-current={view === k ? 'page' : undefined} className={view === k ? 'on' : ''} onClick={() => navigate(k)}>
                <Icon size={19} />
                {navNames[k]}
              </button>
            )
          })}
        </nav>
        {auth ? (
          <button
            className="owner-exit"
            onClick={async () => {
              await stopPhone(phoneApi).catch(() => {})
              await signOutEmail()
              location.reload()
            }}
          >
            Đăng xuất
          </button>
        ) : (
          <button className="owner-exit" onClick={() => location.reload()}>
            Tải lại trang
          </button>
        )}
      </aside>
      <main>
        {auth && view === 'chat' && (
          <section className="messenger-page">
            <div className="messenger-heading">
              <div>
                <div className="meta">HỖ TRỢ KHÁCH HÀNG</div>
                <h2>Hộp thư</h2>
              </div>
              <span>Trả lời trực tiếp trong TN Spa</span>
            </div>
            <Support owner embedded request={api} />
          </section>
        )}
        {view !== 'chat' && (
          <header>
            <div>
              <div className="meta">{c?.brand} · QUẢN TRỊ</div>
              <h1>{names[view]}</h1>
            </div>
            {!editing && (
              <button
                disabled={busy}
                className="alt"
                onClick={() => {
                  reload((n) => n + 1)
                  tell('')
                }}
              >
                <RefreshCw size={18} />
                Tải lại
              </button>
            )}
          </header>
        )}
        {busy && <p role="status">Đang cập nhật…</p>}
        {note && (
          <p role="status" className="note">
            {note}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {c &&
          (view === 'appearance' ? (
            <>{auth && access?.role==='owner' && <OwnerSettings api={api} kind="appIcon"/>}
            <Appearance
              navigate={navigate}
              key={c.version}
              c={c}
              draft={draft}
              edit={(next) => {
                tell('')
                fail('')
                edit(next)
              }}
              save={(data) => action('config', data)}
              busy={busy}
              cancel={() => {
                edit(null)
                fail('')
                tell('')
                window.scrollTo(0, 0)
              }}
            />
            </>
          ) : editing ? (
            <Editor rows={rows}
              locate={(address) => api('locate', { address })}
              key={type}
              {...{
                c,
                type,
                initial: draft,
                save,
                busy,
                error,
                close: () => {
                  edit(null)
                  fail('')
                },
              }}
            />
          ) : (
            <>
              {view === 'profit' && access?.role === 'owner' && (
                <iframe title="Tính lãi gói dịch vụ" srcDoc={profitDocument}
                  onLoad={({ currentTarget }) => {
                    const start = currentTarget.contentWindow?.startPlanner
                    if (start) start(auth ? body => api('profit', body) : null, access.email)
                  }}
                  style={{width:'100%', height:'max(640px, 85dvh)', border:0, borderRadius:16}} />
              )}
              {view === 'phone' && <Phone admin call={phoneApi} />}
              {['directory', 'costs'].includes(view) && (
                <Operations key={view} view={view} api={api} />
              )}
              {view === 'audit' && <Audit key={refresh} />}
              {view === 'orders' &&
                c.spas.some(
                  (s) =>
                    s.active &&
                    !c.staff.some(
                      (t) => t.active && t.areas.includes(s.area) && t.spas.includes(s.id),
                    ),
                ) && (
                  <p className="note">
                    Chưa phân công KTV cho {c.spas.filter(s => s.active && !c.staff.some(t => t.active && t.areas.includes(s.area) && t.spas.includes(s.id))).map(s => s.name).join(', ')}.{' '}
                    <button onClick={() => navigate('spas')}>Phân công tại Spa</button>
                  </p>
                )}
              {access?.role==='partner' && <p className="note"><a href="/partner">Mở cổng đối tác để quản lý tiệm, KTV và doanh thu</a></p>}
              {view === 'orders' && (target?<><LinkedOrder id={target} rows={rows} clear={()=>focusOrder('')}/>{rows.filter(b=>b.id===target).map(b=><Card key={b.id} owner={access?.role==='owner'} {...{b,c,action,busy}}/>)}</>:<Orders owner={access?.role==='owner'} {...{ c, rows, action, busy }} />)}
              {view==='orders'&&access?.role==='owner'&&<SpaFlowRouting/>}
              {view==='daily'&&access?.role==='owner'&&<Daily key={refresh} {...{api,c,rows,records,navigate}} online={!!auth} open={id=>{navigate('orders');focusOrder(id)}}/>}
              {view === 'calendar' && <Calendar {...{ c, rows, edit: start }} />}
              {['revenue', 'reviews'].includes(view) && (
                <Report
                  brand={c.brand}
                  {...{ records, month, setMonth, action, busy, reviews: view === 'reviews' }}
                />
              )}
              {setting&&auth&&access?.role==='owner'&&<ClubAdmin api={api} c={c}/>}
              {setting && auth && access?.role==='owner' && <OwnerSettings api={api} kind="payout"/>}
              {setting && (
                <>
                  <p className="note">
                    {c.city} · {c.open} – {c.close} ·{' '}
                    {c.accepting ? 'Đang nhận lịch' : 'Đã tạm ngừng'} · Kỹ thuật viên nhận {c.share}
                    % mặc định · Phí đặt lại cùng tiệm {c.returnFee ?? 5}%
                  </p>
                  <button onClick={() => start(c)}>Chỉnh sửa cấu hình</button>
                </>
              )}
              {view === 'promotions' && <Promotions request={(body) => api('promotions', body)} />}
              {view === 'access' && access?.role === 'owner' && (
                <AccessPanel suggestions={body=>api('proposals',body)} request={(body) => api('access', body)} spas={c?.spas ?? []} />
              )}
              {view === 'accounts' && access?.role === 'owner' && c &&
                <AccountPanel api={api} c={c} changed={() => reload(n => n + 1)} />}
              {items && (
                <>
                  {view==='staff' && <Coverage c={c}/>}
                  {view === 'areas' && (
                    <p className="note">
                      Địa danh hiển thị trên website · <b>{c.city}</b>
                      <br />
                      Chọn Chỉnh sửa ở khu vực đang phục vụ để đổi địa danh, tâm bản đồ hoặc bán
                      kính.
                    </p>
                  )}
                  <div className="spread filters">
                    <b>{items.filter((x) => x.active).length} đang hoạt động</b>
                    <button disabled={busy} onClick={() => start(fresh(view, c))}>
                      Thêm {names[view].toLowerCase()}
                    </button>
                  </div>
                  {!items.length && (
                    <p className="note">
                      Chưa có hồ sơ. Khi thêm dữ liệu, hệ thống chỉ gợi ý các ca đang mở. Hãy thiết
                      lập khu vực và dịch vụ trước.
                    </p>
                  )}
                  {items.map((v) => (
                    <article key={v.id}>
                      <div className="spread">
                        <h2 className="record-heading">
                          {v.image && <PrivatePhoto className={view} image={v.image} />}
                          {v.name}
                        </h2>
                        <div className="row record-actions">
                          <button
                            className="alt"
                            disabled={busy}
                            aria-label={'Sửa ' + v.name}
                            onClick={() => start(v)}
                          >
                            Chỉnh sửa
                          </button>
                          {view==='services'&&<button type="button" className="alt" aria-label={'Sao chép '+v.name} disabled={busy} onClick={()=>start(copyService(c,v))}>Sao chép</button>}
                          {['areas', 'staff', 'services', 'spas'].includes(view) && (
                            <button
                              className="red"
                              disabled={busy}
                              aria-label={'Xóa ' + v.name}
                              aria-haspopup="dialog"
                              onClick={() => setDeleting(v)}
                            >
                              <Trash2 size={17} /> Xóa
                            </button>
                          )}
                        </div>
                      </div>
                      {!v.active && <span className="badge wait">Tạm ngừng</span>}
                      {view === 'areas' && (
                        <p>
                          Bán kính {v.radius} km · {v.lat}, {v.lng}
                        </p>
                      )}
                      {view === 'services' && (
                        <div className="scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>Phút</th>
                                <th>Tại nhà</th>
                                <th>Tại spa</th>
                              </tr>
                            </thead>
                            <tbody>
                              {v.minutes.map((x, i) => (
                                <tr key={i}>
                                  <td>{x}</td>
                                  <td>{money(v.home[i])}</td>
                                  <td>{money(v.spa[i])}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {view === 'spas' && (
                        <p>
                          {v.address} · {areaNames.get(v.area)} · {v.rooms} phòng · {v.share}%
                        </p>
                      )}
                      {view === 'spas' && v.active && (
                        <Assign key={c.version} {...{ c, v, busy, action }} />
                      )}
                      {view === 'areas' &&
                        !c.staff.some((t) => t.active && t.home && t.areas.includes(v.id)) && (
                          <p className="note">Chưa phân công KTV tại nhà</p>
                        )}
                      {view === 'staff' && (
                        <p>
                          <strong>
                            {v.loginEmail || 'Chưa liên kết email'} ·{' '}
                            {v.paused ? 'Tạm dừng nhận ca' : v.active ? 'Đang nhận ca' : 'Tạm khóa'}
                          </strong>
                          <br />
                          {v.areas.map((a) => areaNames.get(a)).join(', ')} · {v.share ?? c.share}%
                          · {v.years ? v.years + ' năm kinh nghiệm' : 'Chưa nhập kinh nghiệm'}
                          {!v.bio ? ' · Thiếu giới thiệu' : ''}
                          {!v.image ? ' · Thiếu ảnh' : ''}
                        </p>
                      )}
                      {v.open && (
                        <div className="row">
                          <Clock3 size={17} />
                          {v.open} – {v.close} · {v.week.length} ngày/tuần · {v.services.length}{' '}
                          dịch vụ
                        </div>
                      )}
                    </article>
                  ))}
                </>
              )}
            </>
          ))}
      </main>
      {deleting && (
        <DeleteDialog
          c={c}
          type={type}
          item={deleting}
          busy={busy}
          close={() => setDeleting(null)}
          remove={() => action('config/delete', { type, id: deleting.id, version: c.version })}
        />
      )}
    </>
  )
}
function Gate() {
  const [ready, set] = useState('loading')
  const [error, fail] = useState('')
  const verify = async () => {
    await api('identity')
    set('panel')
  }
  useEffect(() => {
    auth
      .authStateReady()
      .then(async () => {
        if (auth.currentUser?.emailVerified) await verify()
        else set('login')
      })
      .catch(async (e) => {
        if ([401,403].includes(e.status)) await signOutEmail()
        fail(e.message)
        set('login')
      })
  }, [])
  if (ready === 'panel') return <Panel />
  const brand = decodeURIComponent(root.dataset.brand)
  return (
    <PortalLogin role="admin" brand={brand} title="Quản trị kinh doanh">
      {error && <p role="alert">{error}</p>}
      {ready === 'loading' ? (
        <p>Đang kiểm tra tài khoản…</p>
      ) : (
        <EmailForm
          admin
          done={() => {
            fail('')
            return verify()
          }}
        />
      )}
    </PortalLogin>
  )
}
createRoot(root).render(auth ? <Gate /> : <Panel />)

