import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock3,
  MapPin,
  UserRound,
} from 'lucide-react'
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
  spas,
  staff,
  timestamp,
  type Area,
  type Booking,
  type Search,
} from './booking'
import { Duration, Switch, When, type Settings } from './Controls'

export function Results({
  query,
  update,
  dates,
  bookings,
  now,
  select,
}: Settings & {
  dates: string[]
  bookings: Booking[]
  now: number
  select: (value: Booking) => void
}) {
  const people = staff
    .map((tech, person) => ({ tech, person, times: slots(query, person, bookings, now) }))
    .filter((result) => result.times.length)
  const spa = spas[areas.indexOf(query.area)]
  const total = price(query.service, query.mode, query.duration)
  const nextDay = !people.length ? firstDay({ ...query, hour: '' }, bookings, now) : ''
  const otherMode = query.mode === 'home' ? 'spa' : 'home'
  const alternative =
    !people.length &&
    staff.some((_, person) => slots({ ...query, mode: otherMode }, person, bookings, now).length)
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
          {query.mode === 'home' ? 'Tận nơi' : spa} · {query.area}
        </span>
        <strong>{money(total)}</strong>
      </div>
      <p className="muted">Giá trọn gói, không bắt buộc tip. Hồ sơ và giờ trống là dữ liệu mẫu.</p>
      {people.map(({ tech, person, times }) => (
        <article className="result" key={person}>
          <div className="tech">
            <span className="avatar">
              {tech.name
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </span>
            <div>
              <b>{tech.name}</b>
              <small>{tech.years} năm kinh nghiệm</small>
            </div>
            <span className="tag">
              <BadgeCheck />
              Đã sát hạch
            </span>
          </div>
          <div className="pills">
            {times.map((hour) => (
              <button
                key={hour}
                aria-label={tech.name + ' lúc ' + hour}
                onClick={() => select({ ...query, person, hour })}
              >
                {hour}
              </button>
            ))}
          </div>
        </article>
      ))}
      {!people.length && (
        <div className="empty" role="status">
          <CalendarDays />
          <h3>Chưa có lịch phù hợp</h3>
          {alternative ? (
            <>
              <p>
                {otherMode === 'spa' ? spa : 'Tại nhà'} còn lịch{' '}
                {query.hour ? 'lúc ' + query.hour : 'trong ngày'} với giá{' '}
                {money(price(query.service, otherMode, query.duration))}.
              </p>
              <button className="primary" onClick={() => update({ mode: otherMode })}>
                Chuyển sang {modes[otherMode].toLowerCase()}
              </button>
            </>
          ) : (
            <p>Chọn giờ khác hoặc xem ngày gần nhất còn lịch.</p>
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

export function Summary({ booking, today }: { booking: Booking; today: string }) {
  const { service, duration, mode, person, area, day, hour } = booking
  return (
    <div className="summary">
      <div className="service-title">
        <span className={'picture p' + service} />
        <div>
          <b>{services[service].name}</b>
          <small>
            {duration} phút · {modes[mode]}
          </small>
        </div>
      </div>
      <p>
        <CalendarDays />
        {dayLabel(day, today)} · {hour}
      </p>
      <p>
        <MapPin />
        {mode === 'home' ? 'Tại nhà' : spas[areas.indexOf(area)]}, {area}, TP.HCM
      </p>
      <p>
        <UserRound />
        Kỹ thuật viên {staff[person].name}
      </p>
      <div className="result-total">
        Tổng cộng<strong>{money(price(service, mode, duration))}</strong>
      </div>
    </div>
  )
}

export function Review({
  booking,
  now,
  today,
  save,
  cancelled,
  success,
  history,
  error,
}: {
  booking: Booking
  now: number
  today: string
  save: () => void
  cancelled: boolean
  success: boolean
  history: () => void
  error: string
}) {
  const fee = cancelCost(booking, now)
  return (
    <>
      {success && (
        <div className="notice">
          <CheckCircle2 />
          Đã lưu lịch mẫu trên trình duyệt này.
        </div>
      )}
      <Summary booking={booking} today={today} />
      {cancelled ? (
        <p className="notice">Phí hủy mô phỏng là {money(fee)}. Bạn sẽ không bị trừ tiền.</p>
      ) : (
        !success && (
          <>
            <p className="muted">
              Giá đã gồm dụng cụ{booking.mode === 'home' && ' và di chuyển trong khu vực'}. Tip tùy
              chọn.
            </p>
            <p className="notice">
              <Clock3 />
              Hủy trước hơn 2 giờ được miễn phí. Từ 30 phút đến 2 giờ, phí 20%. Dưới 30 phút, phí
              50%.
            </p>
            {fee > 0 && <p className="warning">Phí hủy nếu đặt và hủy ngay là {money(fee)}.</p>}
          </>
        )
      )}
      <p className="muted">Bản thử nghiệm không thu tiền hoặc gửi yêu cầu đến cơ sở.</p>
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      <button
        className={'primary full' + (cancelled ? ' danger' : '')}
        onClick={success ? history : save}
      >
        {cancelled ? 'Xác nhận hủy' : success ? 'Xem lịch hẹn của tôi' : 'Xác nhận đặt thử'}
        <ArrowRight />
      </button>
    </>
  )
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
        <p>Lịch bạn đặt thử sẽ xuất hiện ở đây.</p>
        <button className="primary" onClick={search}>
          Tìm lịch trống
        </button>
      </div>
    )
  return (
    <>
      <p className="muted">Lịch mẫu chỉ lưu trên trình duyệt này.</p>
      {bookings.map((b) => (
        <article key={b.day + b.hour} className="appointment">
          <Summary booking={b} today={today} />
          <div className="footer-actions">
            {timestamp(b.day, b.hour) > now ? (
              <button className="link" onClick={() => cancel(b)}>
                Hủy lịch
              </button>
            ) : (
              <span>Đã qua</span>
            )}
            <button className="outline" onClick={() => rebook({ ...b, day: '', hour: '' })}>
              Đặt lại dịch vụ
            </button>
          </div>
        </article>
      ))}
    </>
  )
}
export function Guide() {
  return (
    <>
      <h3>1. Chọn nơi massage</h3>
      <p>
        Chọn tại nhà hoặc tại spa, sau đó chọn dịch vụ, khu vực và thời gian. Bạn có thể đổi hình
        thức để so sánh giá.
      </p>
      <h3>2. Chọn kỹ thuật viên và giờ hẹn</h3>
      <p>
        Bấm “Tìm lịch trống” để xem những người có thể phục vụ. Chọn một giờ dưới tên kỹ thuật viên
        để xem lại đơn.
      </p>
      <h3>3. Xác nhận đặt thử</h3>
      <p>Kiểm tra tổng tiền và phí hủy. Mở “Lịch hẹn của tôi” để xem, hủy hoặc đặt lại dịch vụ.</p>
      <div className="notice">
        <CircleHelp />
        Đây là bản thử nghiệm với dữ liệu mô phỏng. Không có giao dịch thật.
      </div>
    </>
  )
}
