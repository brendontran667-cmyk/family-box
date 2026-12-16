import { BookingServices } from './BookingServices'
import { useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  House,
  MapPin,
  Search as Lens,
  Flower2,
  X,
} from 'lucide-react'
import {
  catalog,
  locationLabel,
  dayLabel,
  hours,
  modes,
  money,
  price,
  services,
  type Search,
} from './booking'

export type Field = 'service' | 'area' | 'date'
export type Settings = { query: Search; update: (change: Partial<Search>) => void }
export const titles = { service: 'Chọn dịch vụ', area: 'Chọn khu vực', date: 'Chọn thời gian' }
export function Modal({
  title,
  close,
  back,
  children,
}: {
  title: string
  close: () => void
  back?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    const dialog = ref.current!
    dialog.scrollTop = 0
    dialog.querySelector('h2')?.focus({ preventScroll: true })
  }, [title])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="modal-heading">
          {back && (
            <button className="icon" aria-label="Quay lại" onClick={back}>
              <ArrowLeft />
            </button>
          )}
          <h2 id="modal-title" tabIndex={-1}>
            {title}
          </h2>
          <button className="icon" aria-label="Đóng" onClick={close}>
            <X />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  )
}
export function Switch({ query, update, showPrices = false }: Settings & { showPrices?: boolean }) {
  return (
    <div className="switch" role="group" aria-label="Nơi massage">
      {(['home', 'spa'] as const).map((mode) => (
        <button key={mode} aria-pressed={query.mode === mode} onClick={() => update({ mode })}>
          {mode === 'home' ? <House /> : <Building2 />}
          <span>
            {modes[mode]}
            {showPrices && (
              <small>{money(price(query.service, mode, query.duration, query.spaId, query.partySize ?? 1))}</small>
            )}
          </span>
        </button>
      ))}
    </div>
  )
}
export function Finder({
  query,
  today,
  choose,
  search,
}: {
  query: Search
  today: string
  choose: (field: Field) => void
  search: () => void
}) {
  return (
    <div className="finder">
      <button onClick={() => choose('service')}>
        <Flower2 />
        <span>
          <b>Dịch vụ</b>
          {services[query.service].name}
        </span>
        <ChevronDown />
      </button>
      <button className="area-choice" onClick={() => choose('area')}>
        <MapPin />
        <span>
          <b>Khu vực</b>
          {locationLabel(query.area, catalog.city)}
        </span>
        <ChevronDown />
      </button>
      <button onClick={() => choose('date')}>
        <CalendarDays />
        <span>
          <b>Thời gian</b>
          {query.day
            ? dayLabel(query.day, today) + (query.hour ? ' · ' + query.hour : '')
            : 'Sớm nhất có thể'}
        </span>
        <ChevronDown />
      </button>
      <button className="primary" onClick={search}>
        <Lens />
        <span>
          Chọn giờ hẹn
          <small>
            {query.duration} phút ·{' '}
            {money(price(query.service, query.mode, query.duration, query.spaId))}
          </small>
        </span>
      </button>
    </div>
  )
}

export function Duration({ query, update }: Settings) {
  return (
    <div className="pills" role="group" aria-label="Thời lượng">
      {services[query.service].minutes.map((duration) => (
        <button
          key={duration}
          aria-pressed={duration === query.duration}
          onClick={() => update({ duration })}
        >
          {duration} phút
        </button>
      ))}
    </div>
  )
}
export function When({ query, update, dates }: Settings & { dates: string[] }) {
  return <div className="guest-time">
    <fieldset><legend>Ngày hẹn</legend><div className="day-strip">
      {dates.map(day => {
        const [weekday, date] = dayLabel(day, dates[0]).split(', ')
        return <button type="button" key={day} aria-pressed={query.day === day}
          onClick={() => update({ day, hour: '' })}><small>{weekday}</small><b>{date}</b></button>
      })}
    </div></fieldset>
    <fieldset><legend>Giờ bắt đầu</legend>
      <button type="button" aria-pressed={!query.hour} onClick={() => update({ hour: '' })}>Bất kỳ</button>
      <div className="hour-grid">{hours.map(hour => <button type="button" key={hour}
        aria-pressed={query.hour === hour} onClick={() => update({ hour, day: query.day || dates[0] })}>{hour}</button>)}</div>
    </fieldset>
  </div>
}
export function Picker({
  field,
  query,
  update,
  dates,
  done,
}: Settings & {
  field: Field
  dates: string[]
  done: (change?: Partial<Search>) => void
}) {
  if (field === 'date')
    return (
      <>
        <When query={query} update={update} dates={dates} />
        <p className="muted">Giờ Việt Nam. Nhận yêu cầu trong {catalog.days} ngày tới.</p>
        <div className="footer-actions">
          <button className="link" onClick={() => done({ day: '', hour: '' })}>
            Sớm nhất có thể
          </button>
          <button className="primary" onClick={() => done()}>
            Áp dụng
          </button>
        </div>
      </>
    )
  if (field === 'area')
    return (
      <>
        <p className="muted">Khu vực phục vụ tại {catalog.city}</p>
        {catalog.areas.map(({ name: area, radius }) => (
          <button className="choice" key={area} onClick={() => done({ area })}>
            <MapPin />
            <span>
              {area}
              <small>Bán kính phục vụ {radius} km</small>
            </span>
            {query.area === area && <Check />}
          </button>
        ))}
      </>
    )
  return (
    <>
      <BookingServices query={query} update={update} />
      <h3>Thời lượng</h3>
      <Duration query={query} update={update} />
      <div className="footer-actions">
        <strong>{money(price(query.service, query.mode, query.duration, query.spaId))}</strong>
        <button className="primary" onClick={() => done()}>
          Áp dụng
        </button>
      </div>
    </>
  )
}
