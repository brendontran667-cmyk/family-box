import { t } from './i18n'
import { useState } from 'react'
import { GoogleAuthProvider, linkWithPopup } from 'firebase/auth'
import { emailAuth, emailError } from './email'
import {
  type Booking,
  type Search,
  services,
  catalog,
  price,
  money,
  serviceAvailable,
} from './booking'
import { api, type Session } from './api'
import { addonAllowed } from './service-rules.ts'
import './club.css'

export type Line = { service: number; duration: number }
type Pass = {
  id: string
  name: string
  kind: string
  code: string
  balance: number
  hold?: string
  until?: number
  credit: number
  units: number
  price: number
  days: number
  service?: number
  duration?: number
}
type Member = {
  code: string
  points?:number
  tier: string
  paid: number
  next: number | null
  invited: number
  canRefer: boolean
  passes: Pass[]
  plans: Pass[]
}
const inputCode = new URLSearchParams(location.search).get('ref') ?? ''
const key = (s: Session) => 'tn:draft:' + s.id
type Draft = { booking: Search; extras: Line[]; weeks: number }
export function draftFor(s: Session): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key(s)) ?? 'null')
    if (
      !d?.booking ||
      !Number.isInteger(d.weeks) ||
      d.weeks < 1 ||
      d.weeks > 8 ||
      !Array.isArray(d.extras) ||
      d.extras.length > 4 ||
      !d.extras.every((x: Line) => Number.isInteger(x?.service) && Number.isInteger(x?.duration))
    )
      return null
    return d
  } catch {
    return null
  }
}
export function forget(s: Session) {
  try {
    localStorage.removeItem(key(s))
  } catch {}
}
export function DraftButton({
  session,
  booking: b,
  extras,
  weeks,
}: {
  session: Session
  booking: Search
  extras: Line[]
  weeks: number
}) {
  const [note, set] = useState('')
  function save() {
    const { mode, area, spaId, techId, day, hour, service, duration, partySize } = b
    try {
      localStorage.setItem(
        key(session),
        JSON.stringify({
          booking: { mode, area, spaId, techId, day, hour, service, duration, partySize },
          extras,
          weeks,
        }),
      )
      set('Đã lưu trên máy này. Chưa giữ chỗ. Vào Tài khoản khi có mạng để chọn lại giờ.')
    } catch {
      set('Không thể lưu trên thiết bị này.')
    }
  }
  return (
    <div className="club">
      <button className="link" type="button" onClick={save}>
        {t('Lưu lịch nháp trên máy')}
      </button>
      {note && <p role="status">{note}</p>}
    </div>
  )
}
export function MemberPanel({ session, book, expanded }: { expanded?: boolean; session: Session; book: (b: Search) => void }) {
  const [offers,setOffers]=useState<import('./Highlands').Feed['offers']>()
  const [m, M] = useState<Member>(),
    [msg, N] = useState(''),
    [busy, B] = useState(false),
    [ref, R] = useState(inputCode),
    [draft, D] = useState(() => draftFor(session))
  async function load(body?: object) {
    B(true)
    N('')
    try {
      if (body) await api('/membership', session, body)
      M(await api<Member>('/membership', session))
      void api<import('./Highlands').Feed>('/catalog?showcase=1',null).then(x=>setOffers(x.offers)).catch(()=>setOffers(undefined))
      if (body) N('Đã cập nhật.')
    } catch (e) {
      N((e as Error).message)
    } finally {
      B(false)
    }
  }
  const user = emailAuth().currentUser
  const link = location.origin + '/?ref=' + m?.code
  return (
    <>
      {draft && (
        <section className="club">
          <b>
            Lịch nháp · {draft.booking.day} · {draft.booking.hour}
          </b>
          <p>{services[draft.booking.service]?.name} · Chưa giữ chỗ</p>
          <button className="link" onClick={() => book(draft.booking)}>
            {t('Kiểm tra lại giá và giờ')}
          </button>
          <button
            className="link"
            onClick={() => {
              forget(session)
              D(null)
            }}
          >
            {t('Xóa nháp')}
          </button>
        </section>
      )}
      <details
        className="club"
        open={expanded || !!inputCode || undefined}
        onToggle={(e) => {
          if (e.currentTarget.open && !m && !busy) void load()
        }}
      >
        <summary>{t('Thành viên · Gói của tôi · Giới thiệu')}</summary>
        {busy && <p>Đang tải…</p>}
        {msg && <p role="status">{msg}</p>}
        {m && (
          <>
            <h3>
              {t('Hạng')} {t(m.tier)} · {money(m.paid)} · {m.points??0} {t('điểm')}
            </h3>
            <section><h3>{t('Ưu đãi và quyền lợi của tôi')}</h3>
            <p>{t('Có thể đổi')} · {money(Math.floor((m.points??0)/100)*10000)} · {t('100 điểm đổi 10.000đ')}</p>
            {offers?.map(o=><p key={o.code}><strong>{o.code}</strong> · {o.type==='percent'?o.value+'%':money(o.value)} {o.expiresAt&&' · '+t('Hạn dùng')+' '+new Date(o.expiresAt).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</p>)}</section>
            {m.next && (
              <>
                <progress value={m.paid} max={m.next} />
                <p>Còn {money(m.next - m.paid)} để lên hạng</p>
              </>
            )}
            <p>Tính theo dịch vụ đã thanh toán, không gồm tip.</p>
            {!m.code ? (
              <button disabled={busy} className="primary" onClick={() => load({ action: 'join' })}>
                {t('Tạo mã thành viên')}
              </button>
            ) : (
              <>
                <p>
                  Mã thành viên và giới thiệu · <b>{m.code}</b>
                </p>
                <p>{m.invited} khách được giới thiệu đã thanh toán lần đầu</p>
                <input
                  readOnly
                  aria-label="Liên kết giới thiệu"
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  className="link"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link)
                      N('Đã sao chép.')
                    } catch {
                      N('Chọn và sao chép liên kết bên trên.')
                    }
                  }}
                >
                  {t('Sao chép liên kết')}
                </button>
                {m.canRefer && (
                  <>
                    <label>
                      {t('Mã người giới thiệu')}
                      <input
                        maxLength={12}
                        value={ref}
                        onChange={(e) => R(e.target.value.trim().toUpperCase())}
                      />
                    </label>
                    <button
                      disabled={busy || ref.length !== 12}
                      className="link"
                      onClick={() => load({ action: 'refer', code: ref })}
                    >
                      {t('Ghi nhận giới thiệu')}
                    </button>
                  </>
                )}
              </>
            )}
            {m.passes.map((p) => (
              <p key={p.id}>
                <b>
                  {p.name} · {p.code}
                </b>
                <br />
                {balance(p)} ·{' '}
                {p.until ? 'Đến ' + new Date(p.until).toLocaleString('vi-VN') : 'Không hết hạn'}
                {p.hold ? ' · Đang giữ cho ca #' + p.hold.slice(0, 8) : ''}
              </p>
            ))}
            {m.plans.length > 0 && <h4>Gói đang bán · Liên hệ chủ nền tảng để kích hoạt</h4>}
            {m.plans.map((p) => (
              <p key={p.id}>
                <b>
                  {p.name} · {money(p.price)}
                </b>
                <br />
                {p.kind === 'gift'
                  ? 'Thẻ ' + money(p.credit)
                  : p.units +
                    ' lượt ' +
                    services[p.service!]?.name +
                    ' ' +
                    p.duration +
                    ' phút · tối đa ' +
                    money(p.credit) +
                    '/lượt'}{' '}
                · {p.kind === 'month' ? '1 tháng' : p.days ? p.days + ' ngày' : 'Không hết hạn'}
              </p>
            ))}
            {user && !user.providerData?.some((x) => x.providerId === 'google.com') && (
              <button
                className="link"
                onClick={async () => {
                  try {
                    const provider = new GoogleAuthProvider()
                    provider.setCustomParameters({ login_hint: user.email ?? '' })
                    await linkWithPopup(user, provider)
                    N('Đã liên kết Google.')
                  } catch (e) {
                    N(emailError(e))
                  }
                }}
              >
                {t('Liên kết Google')}
              </button>
            )}
          </>
        )}
      </details>
    </>
  )
}
function balance(p: Pass) {
  return p.kind === 'gift'
    ? money(p.balance)
    : p.balance + ' lượt · ' + services[p.service!]?.name + ' ' + p.duration + ' phút'
}
export function ExtraPicker({
  booking: b,
  lines,
  add,
}: {
  booking: Search
  lines: Line[]
  add: (x: Line) => void
}) {
  const spa = b.mode === 'spa' ? catalog.spas.find((x) => x.id === b.spaId) : null
  return (
    <label>
      {t('Thêm dịch vụ nối tiếp')}
      {b.mode === 'home' && catalog.services[b.service]?.homeBody &&
        <small>{t('Chọn các dịch vụ này khi hoàn tất đặt massage body tại nhà.')}</small>}
      <select
        value=""
        onChange={(e) => {
          if (e.target.value) add(JSON.parse(e.target.value))
        }}
      >
        <option value="">{t('Chọn dịch vụ và thời lượng')}</option>
        {services.map(
          (s, service) =>
            serviceAvailable(s, b.mode) &&
            addonAllowed(catalog.services[b.service], s, b.mode) &&
            service !== b.service &&
            s.unit !== 'cặp' &&
            !lines.some((x) => x.service === service) &&
            (!spa || spa.services.includes(service)) &&
            s.minutes.map((duration) => (
              <option key={service + '-' + duration} value={JSON.stringify({ service, duration })}>
                {s.name} · {duration} phút · {money(price(service, b.mode, duration, b.spaId))}
              </option>
            )),
        )}
      </select>
    </label>
  )
}
export function ManageVisit({
  b,
  session,
  refresh,
}: {
  b: Booking
  session: Session
  refresh: () => void
}) {
  const [wallet, W] = useState<Pass[]>(),
    [note, N] = useState(''),
    [busy, B] = useState(false)
  async function act(payload?: object, extra = false) {
    B(true)
    N('')
    try {
      if (payload) {
        await api(extra ? '/bookings/' + b.id + '/extra' : '/membership', session, payload)
        W(undefined)
        refresh()
      } else
        W(
          (await api<Member>('/membership', session)).passes.filter(
            (p) =>
              p.balance &&
              !p.hold &&
              (!p.until ||
                p.until > Math.max(Date.now(), Date.parse(b.day + 'T' + b.hour + ':00+07:00'))) &&
              (p.kind === 'gift' ||
                (p.service === b.service &&
                  p.duration === b.duration &&
                  !b.extras?.length &&
                  (b.groupSize ?? 1) === 1)),
          ),
        )
    } catch (e) {
      N((e as Error).message)
    } finally {
      B(false)
    }
  }
  const lines = b.extras ?? []
  return (
    <details className="club">
      <summary>{t('Điều chỉnh dịch vụ và dùng gói')}</summary>
      <fieldset disabled={busy}>
        {!b.series &&
          !b.redemption &&
          (b.groupSize ?? 1) === 1 &&
          lines.length < 4 &&
          !b.change &&
          !['started', 'travel', 'arrived', 'finished'].includes(b.progress ?? '') &&
          Date.parse(b.day + 'T' + b.hour + ':00+07:00') > Date.now() && (
            <ExtraPicker
              booking={b}
              lines={lines}
              add={(line) => {
                const amount = price(line.service, b.mode, line.duration, b.spaId)
                if (
                  confirm(
                    'Thêm ' +
                      services[line.service].name +
                      ' · ' +
                      line.duration +
                      ' phút · +' +
                      money(amount) +
                      '? Tổng mới ' +
                      money(b.price + amount),
                  )
                )
                  void act({ line, previous: b.price, amount }, true)
              }}
            />
          )}
        {b.status === 'confirmed' &&
          (b.redemption ? (
            <button className="link" onClick={() => act({ action: 'apply', booking: b.id })}>
              {t('Bỏ gói đã chọn')}
            </button>
          ) : (
            <>
              <button className="link" onClick={() => act()}>
                {t('Xem gói và thẻ có thể dùng')}
              </button>
              {wallet?.length === 0 && <p>Không có số dư khả dụng.</p>}
              {wallet?.map((p) => (
                <button
                  className="link"
                  key={p.id}
                  onClick={() => {
                    if (
                      confirm(
                        'Giữ ' +
                          (p.kind === 'gift' ? money(Math.min(p.balance, b.price)) : '1 lượt') +
                          ' cho lịch này? Trừ khi chủ nền tảng xác nhận thu.',
                      )
                    )
                      void act({ action: 'apply', booking: b.id, pass: p.id })
                  }}
                >
                  {p.name} · {balance(p)}
                </button>
              ))}
            </>
          ))}
      </fieldset>
      {note && <p role="alert">{note}</p>}
    </details>
  )
}
