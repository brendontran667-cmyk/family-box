import { lazy, Suspense, useState } from 'react'
import { CalendarDays, CheckCircle2, CircleHelp, Clock3, MapPin, UserRound } from 'lucide-react'
import {
  areas,
  cancelCost,
  dayLabel,
  firstDay,
  modes,
  money,
  price,
  services,
  slots,
  timestamp,
  type Area,
  type Booking,
  type Search,
  type Point,
} from './booking'
import { Duration, Switch, When, type Settings } from './Controls'
const Location = lazy(() => import('./Location'))

export function Results({
  query,
  update,
  dates,
  now,
  select,
}: Settings & {
  dates: string[]
  now: number
  select: (value: Search) => void
}) {
  const times = slots(query, now)
  const total = price(query.service, query.mode, query.duration)
  const nextDay = firstDay({ ...query, hour: '' }, now)
  const otherMode = query.mode === 'home' ? 'spa' : 'home'
  const alternative = !times.length && slots({ ...query, mode: otherMode }, now).length > 0
  return (
    <>
      <Switch query={query} update={update} showPrices />
      <div className="selects">
        <label>
          Dịch vụ
          <select
            value={query.service}
            onChange={(e) => update({ service: Number(e.target.value) })}
          >
            {services.map((item, index) => (
              <option value={index} key={index}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Khu vực
          <select value={query.area} onChange={(e) => update({ area: e.target.value as Area })}>
            {areas.map((area) => (
              <option key={area}>{area}</option>
            ))}
          </select>
        </label>
      </div>
      <Duration query={query} update={update} />
      <When query={query} update={update} dates={dates} />
      <div className="result-total">
        <MapPin />
        <span>
          {modes[query.mode]} · {query.area}
        </span>
        <strong>{money(total)}</strong>
      </div>

      <p className="muted">
        Giá dự kiến. Chọn giờ mong muốn để FamilyBox kiểm tra{' '}
        {query.mode === 'spa' ? 'spa và kỹ thuật viên' : 'kỹ thuật viên'} trong khu vực.
      </p>
      {times.length > 0 ? (
        <>
          <h3>Giờ mong muốn</h3>
          <div className="pills">
            {times.map((hour) => (
              <button
                key={hour}
                aria-label={'Chọn lúc ' + hour}
                onClick={() => select({ ...query, hour })}
              >
                {hour}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="empty" role="status">
          <CalendarDays />
          <h3>Chưa có lịch phù hợp</h3>
          <p>Vui lòng đặt trước ít nhất {query.mode === 'home' ? 60 : 15} phút.</p>
          {alternative && (
            <button className="primary" onClick={() => update({ mode: otherMode })}>
              Chuyển sang {modes[otherMode].toLowerCase()}
            </button>
          )}
          <div>
            <button
              className={alternative ? 'link' : 'primary'}
              onClick={() => update({ day: nextDay, hour: '' })}
            >
              Xem lịch {dayLabel(nextDay, dates[0]).toLowerCase()}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
export function Summary({ booking: b, today }: { booking: Search | Booking; today: string }) {
  const saved = 'id' in b ? b : null
  return (
    <div className="summary">
      <div className="service-title">
        <span className={'picture p' + b.service} />
        <div>
          <b>{services[b.service].name}</b>
          <small>
            {b.duration} phút · {modes[b.mode]}
          </small>
        </div>
      </div>
      <p>
        <CalendarDays />
        {dayLabel(b.day, today)} · {b.hour}
      </p>
      <p>
        <MapPin />
        {saved?.venue || saved?.address || modes[b.mode]}, {b.area}, TP.HCM
      </p>
      {saved?.technician && (
        <p>
          <UserRound />
          Kỹ thuật viên {saved.technician}
        </p>
      )}
      <div className="result-total">
        Dự kiến<strong>{money(saved?.price ?? price(b.service, b.mode, b.duration))}</strong>
      </div>
    </div>
  )
}
export function Checkout({
  booking,
  today,
  send,
  busy,
  error,
}: {
  booking: Search
  today: string
  send: (data: object) => void
  busy: boolean
  error: string
}) {
  const [point, setPoint] = useState<Point | null>(null)
  const [requestKey] = useState(() => crypto.randomUUID())
  return (
    <form
      className="entry"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        send({
          ...booking,
          requestKey,
          name: data.get('name'),
          phone: data.get('phone'),
          address: data.get('address'),
          ...point,
          price: price(booking.service, booking.mode, booking.duration),
        })
      }}
    >
      <Summary booking={booking} today={today} />
      <label>
        Họ và tên
        <input
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          placeholder="Tên người nhận dịch vụ"
        />
      </label>
      <label>
        Số điện thoại
        <input
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          maxLength={20}
          placeholder="Số di động để xác nhận lịch"
        />
      </label>
      {booking.mode === 'home' ? (
        <>
          <label>
            Địa chỉ tại {booking.area}
            <input
              name="address"
              required
              minLength={6}
              maxLength={200}
              autoComplete="street-address"
              placeholder="Số nhà, đường, phường, căn hộ"
            />
          </label>
          <Suspense fallback={<p>Đang tải bản đồ…</p>}>
            <Location area={booking.area} point={point} change={setPoint} />
          </Suspense>
        </>
      ) : (
        <p className="notice">
          FamilyBox sẽ liên hệ để thống nhất spa tại {booking.area}. Địa chỉ tiệm sẽ hiện trong lịch
          sau khi được duyệt.
        </p>
      )}
      <p className="muted">
        FamilyBox lưu thông tin bạn gửi để liên hệ và điều phối dịch vụ. Đơn chờ duyệt được hủy miễn
        phí. Chưa thu tiền trực tuyến.
      </p>
      <p className="notice">
        <Clock3 />
        Khi đã xác nhận, hủy trước hơn 2 giờ miễn phí, từ 30 phút đến 2 giờ dự kiến 20%, dưới 30
        phút 50%.
      </p>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      <button className="primary full" disabled={busy}>
        {busy ? 'Đang gửi…' : 'Gửi yêu cầu đặt lịch'}
      </button>
    </form>
  )
}
export function Receipt({
  booking,
  today,
  history,
}: {
  booking: Booking
  today: string
  history: () => void
}) {
  return (
    <>
      <div className="notice">
        <CheckCircle2 />
        Đơn #{booking.id.slice(0, 8).toUpperCase()} đang chờ duyệt. Vui lòng đợi FamilyBox liên hệ
        trước giờ hẹn.
      </div>
      <Summary booking={booking} today={today} />
      <p className="muted">Bạn có thể theo dõi trạng thái trong Lịch hẹn của tôi.</p>
      <button className="primary full" onClick={history}>
        Xem lịch hẹn của tôi
      </button>
    </>
  )
}
export function Cancel({
  booking,
  now,
  today,
  save,
  busy,
  error,
}: {
  booking: Booking
  now: number
  today: string
  save: () => void
  busy: boolean
  error: string
}) {
  const fee = cancelCost(booking, now)
  return (
    <>
      <Summary booking={booking} today={today} />
      <p className="notice">
        {fee
          ? 'Phí hủy dự kiến ' + money(fee) + '. FamilyBox sẽ liên hệ, hệ thống không tự trừ tiền.'
          : 'Bạn có thể hủy miễn phí.'}
      </p>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      <button className="primary full danger" onClick={save} disabled={busy}>
        Xác nhận hủy
      </button>
    </>
  )
}
const states = {
  pending: 'Chờ duyệt',
  confirmed: 'Đã xác nhận',
  declined: 'Đã từ chối',
  cancelled: 'Đã hủy',
}
export function History({
  bookings,
  now,
  today,
  cancel,
  rebook,
  search,
}: {
  bookings: Booking[]
  now: number
  today: string
  cancel: (value: Booking) => void
  rebook: (value: Search) => void
  search: () => void
}) {
  if (!bookings.length)
    return (
      <div className="empty">
        <CalendarDays />
        <h3>Chưa có lịch hẹn</h3>
        <p>Yêu cầu của bạn sẽ xuất hiện ở đây.</p>
        <button className="primary" onClick={search}>
          Chọn giờ hẹn
        </button>
      </div>
    )
  return (
    <>
      {bookings.map((b) => {
        const past = timestamp(b.day, b.hour) <= now
        const active = ['pending', 'confirmed'].includes(b.status)
        return (
          <article key={b.id} className="appointment">
            <div className="order-state">
              <b>
                {past && active
                  ? b.status === 'pending'
                    ? 'Hết hạn'
                    : 'Đã qua'
                  : states[b.status]}
              </b>{' '}
              · #{b.id.slice(0, 8).toUpperCase()}
            </div>
            <Summary booking={b} today={today} />
            <div className="footer-actions">
              {!past && active && (
                <button className="link" onClick={() => cancel(b)}>
                  Hủy lịch
                </button>
              )}
              <button
                className="outline"
                onClick={() =>
                  rebook({
                    mode: b.mode,
                    service: b.service,
                    area: b.area,
                    duration: b.duration,
                    day: '',
                    hour: '',
                  })
                }
              >
                Đặt lại dịch vụ
              </button>
            </div>
          </article>
        )
      })}
    </>
  )
}
export function Guide() {
  return (
    <>
      <h3>Chọn dịch vụ và giờ mong muốn</h3>
      <p>
        So sánh giá dự kiến tại nhà và tại spa. Chọn khu vực và giờ trong 7 ngày tới theo giờ Việt
        Nam.
      </p>
      <h3>Đăng nhập bằng Authenticator</h3>
      <p>
        Lần đầu, tạo tài khoản và quét mã QR bằng ứng dụng Authenticator. Lần sau, nhập mã tài khoản
        trên ứng dụng cùng OTP 6 số.
      </p>
      <h3>Gửi yêu cầu và chờ duyệt</h3>
      <p>
        Nhập số điện thoại để được liên hệ. Nếu đặt tại nhà, nhập địa chỉ và ghim vị trí nếu cần.
      </p>
      <div className="notice">
        <CircleHelp />
        Mở “Lịch hẹn của tôi” để xem, hủy hoặc đặt lại. Chỉ đến spa sau khi lịch đã được xác nhận và
        có địa chỉ.
      </div>
    </>
  )
}
