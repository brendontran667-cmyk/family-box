import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock3,
  Heart,
  Menu,
  ReceiptText,
} from 'lucide-react'
import {
  dateOptions,
  firstDay,
  money,
  openSlot,
  price,
  services,
  timestamp,
  type Booking,
  type Search,
} from './booking'
import { Finder, Modal, Picker, Switch, titles, type Field } from './Controls'
import { Guide, History, Results, Review } from './Schedule'

const headings = {
  ...titles,
  results: 'Chọn kỹ thuật viên và giờ',
  review: 'Kiểm tra lịch hẹn',
  booked: 'Đặt thử thành công',
  history: 'Lịch hẹn của tôi',
  cancel: 'Hủy lịch hẹn?',
  favorites: 'Dịch vụ yêu thích',
  menu: 'Khám phá',
  guide: 'Cách đặt lịch',
  all: 'Tất cả dịch vụ',
}
type View = keyof typeof headings
const initial: Search = {
  mode: 'home',
  area: 'Quận 1',
  service: 0,
  duration: 60,
  day: '',
  hour: '',
}
function changed(query: Search, patch: Partial<Search>) {
  const next = { ...query, ...patch }
  if (!services[next.service].minutes.includes(next.duration)) next.duration = 60
  return next
}
function readList<T>(key: string): T[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}
const storage = 'familybox:bookings:v1'
const saved = 'familybox:favorites:v1'
function Brand() {
  return (
    <a className="brand" href="#top">
      <img src={import.meta.env.BASE_URL + 'lotus.svg'} alt="" />
      FamilyBox
    </a>
  )
}
export default function App() {
  const [now, setNow] = useState(Date.now)
  const dates = dateOptions(now)
  const [view, setView] = useState<View | null>(null)
  const [query, setQuery] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [favorite, setFavorite] = useState(() => readList<number>(saved))
  const [bookings, setBookings] = useState(() => readList<Booking>(storage))
  const [selected, setSelected] = useState<Booking>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    const sync = () => {
      setBookings(readList<Booking>(storage))
      setFavorite(readList<number>(saved))
    }
    window.addEventListener('storage', sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', sync)
    }
  }, [])
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 2500)
      return () => clearTimeout(timer)
    }
  }, [message])
  useEffect(() => {
    if (query.day && query.day < dates[0]) setQuery((q) => ({ ...q, day: '', hour: '' }))
  }, [dates[0], query.day])
  function toggle(index: number) {
    const exists = favorite.includes(index)
    const next = exists ? favorite.filter((id) => id !== index) : [...favorite, index]
    setFavorite(next)
    try {
      localStorage.setItem(saved, JSON.stringify(next))
      setMessage(exists ? 'Đã bỏ khỏi yêu thích' : 'Đã lưu vào yêu thích')
    } catch {
      setMessage('Không thể lưu lâu dài trên thiết bị này.')
    }
  }
  function choose(field: Field) {
    setDraft(query)
    setView(field)
  }
  function showResults(value = query) {
    const time = Date.now()
    setNow(time)
    setQuery({ ...value, day: value.day || firstDay(value, bookings, time) })
    setView('results')
  }
  function pick(value: Booking, page: 'review' | 'cancel') {
    setSelected(value)
    setError('')
    setView(page)
  }
  function save() {
    if (!selected) return
    const time = Date.now()
    const list = readList<Booking>(storage)
    const removing = view === 'cancel'
    if (removing && timestamp(selected.day, selected.hour) <= time)
      return setError('Đã đến giờ hẹn. Bạn không thể hủy lịch này.')
    if (!removing && !openSlot(selected, list, time)) {
      setBookings(list)
      setNow(time)
      return setError('Giờ này không còn trống. Hãy quay lại chọn giờ khác.')
    }
    const next = removing
      ? list.filter(
          (b) =>
            !(b.day === selected.day && b.hour === selected.hour && b.person === selected.person),
        )
      : [...list, selected].sort((a, b) => timestamp(a.day, a.hour) - timestamp(b.day, b.hour))
    try {
      localStorage.setItem(storage, JSON.stringify(next))
    } catch {
      return setError('Trình duyệt đang chặn lưu dữ liệu. Chưa thể cập nhật lịch.')
    }
    setBookings(next)
    setView(removing ? 'history' : 'booked')
    if (removing) setMessage('Đã hủy lịch mẫu')
  }
  const settings = { query, update: (patch: Partial<Search>) => setQuery((q) => changed(q, patch)) }
  const close = () => setView(null)
  const nav = (
    <>
      <a href="#top" onClick={close} aria-current="page">
        Trang chủ
      </a>
      <a href="#dich-vu" onClick={close}>
        Dịch vụ
      </a>
      <button onClick={() => showResults()}>Kỹ thuật viên</button>
      <button onClick={() => setView('guide')}>Cách đặt lịch</button>
    </>
  )
  const toast = message && (
    <div role="status" className="toast">
      {message}
    </div>
  )
  return (
    <div id="top">
      <header>
        <div className="wrap navbar">
          <Brand />
          <nav>{nav}</nav>
          <div className="tools">
            <button
              className="icon"
              aria-label="Dịch vụ yêu thích"
              onClick={() => setView('favorites')}
            >
              <Heart fill={favorite.length ? 'currentColor' : 'none'} />
            </button>
            <button
              className="outline"
              aria-label="Lịch hẹn của tôi"
              onClick={() => setView('history')}
            >
              <CalendarDays />
              <span>Lịch hẹn của tôi</span>
              {bookings.length > 0 && <i />}
            </button>
            <button aria-label="Mở menu" className="icon mobile" onClick={() => setView('menu')}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main>
        <section aria-label="Đặt lịch massage" className="hero">
          <div className="wrap">
            <div className="intro">
              <h1>
                Massage thư giãn
                <br />
                <em>theo cách của bạn</em>
              </h1>
              <p>
                Đặt tại nhà hoặc đến spa
                <span className="desktop"> với kỹ thuật viên đã qua sát hạch</span>.<br />
                Giá trọn gói, tip tùy chọn.
              </p>
              <Switch {...settings} />
            </div>
            <Finder query={query} today={dates[0]} choose={choose} search={() => showResults()} />
          </div>
        </section>
        <section className="wrap services" id="dich-vu">
          <div className="section-title">
            <h2>Dịch vụ nổi bật</h2>
            <button className="link" onClick={() => setView('all')}>
              Xem tất cả <ArrowRight />
            </button>
          </div>
          <div className="cards">
            {services.map((item, id) => (
              <article key={item.name} className="card">
                <button
                  className="card-main"
                  onClick={() => showResults(changed(query, { service: id }))}
                >
                  <span className={'picture p' + id} />
                  <span className="card-body">
                    <b>{item.name}</b>
                    <span>
                      <Clock3 />
                      {item.minutes[0]}–{item.minutes.at(-1)} phút
                    </span>
                    <span>
                      Từ <strong>{money(price(id, query.mode, 60))}</strong>
                      <ArrowRight />
                    </span>
                  </span>
                </button>
                <button
                  className="heart"
                  aria-label={'Yêu thích ' + item.name}
                  aria-pressed={favorite.includes(id)}
                  onClick={() => toggle(id)}
                >
                  <Heart fill={favorite.includes(id) ? 'currentColor' : 'none'} />
                </button>
              </article>
            ))}
          </div>
        </section>
        <section className="wrap benefits" aria-label="Quyền lợi dự kiến">
          <div>
            <BadgeCheck />
            <div>
              <b>Tay nghề được kiểm tra</b>
              <small>Sát hạch theo từng dịch vụ</small>
            </div>
          </div>
          <div>
            <ReceiptText />
            <div>
              <b>Giá trọn gói</b>
              <small>Biết trước tổng tiền, tip tùy chọn</small>
            </div>
          </div>
          <div>
            <CalendarCheck />
            <div>
              <b>Hủy miễn phí</b>
              <small>Trước giờ hẹn hơn 2 tiếng</small>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <span>Bản thử nghiệm · Hồ sơ, giá và lịch hẹn chỉ để minh họa</span>
          <button className="link" onClick={() => setView('guide')}>
            Cách đặt lịch <ChevronRight />
          </button>
        </div>
      </footer>
      {!view && toast}
      {view && (
        <Modal
          title={headings[view]}
          close={close}
          back={
            view === 'review'
              ? () => setView('results')
              : view === 'cancel'
                ? () => setView('history')
                : undefined
          }
        >
          {toast}
          {view === 'menu' && <nav>{nav}</nav>}
          {view === 'guide' && <Guide />}
          {(view === 'service' || view === 'area' || view === 'date') && (
            <Picker
              field={view}
              query={draft}
              update={(p) => setDraft((d) => changed(d, p))}
              dates={dates}
              done={(patch) => {
                setQuery(changed(draft, patch || {}))
                close()
              }}
            />
          )}
          {view === 'results' && (
            <Results
              {...settings}
              dates={dates}
              bookings={bookings}
              now={now}
              select={(b) => pick(b, 'review')}
            />
          )}
          {selected && (view === 'review' || view === 'booked' || view === 'cancel') && (
            <Review
              booking={selected}
              now={now}
              today={dates[0]}
              save={save}
              history={() => setView('history')}
              cancelled={view === 'cancel'}
              success={view === 'booked'}
              error={error}
            />
          )}
          {view === 'history' && (
            <History
              bookings={bookings}
              now={now}
              today={dates[0]}
              cancel={(b) => pick(b, 'cancel')}
              rebook={showResults}
              search={() => showResults()}
            />
          )}
          {(view === 'all' || view === 'favorites') && (
            <>
              {view === 'favorites' && !favorite.length ? (
                <div className="empty">
                  <Heart />
                  <h3>Chưa có dịch vụ yêu thích</h3>
                  <p>Chọn hình trái tim trên dịch vụ bạn muốn lưu.</p>
                  <button className="primary" onClick={() => setView('all')}>
                    Khám phá dịch vụ
                  </button>
                </div>
              ) : (
                <>
                  <Switch {...settings} />
                  {services.map(
                    (s, id) =>
                      (view === 'all' || favorite.includes(id)) && (
                        <div key={id} className="catalog">
                          <div className="service-title">
                            <span className={'picture p' + id} />
                            <b>{s.name}</b>
                            <button
                              className="icon"
                              aria-label={'Yêu thích ' + s.name}
                              aria-pressed={favorite.includes(id)}
                              onClick={() => toggle(id)}
                            >
                              <Heart fill={favorite.includes(id) ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                          <p>{s.description}</p>
                          {s.minutes.map((duration) => (
                            <button
                              className="rate"
                              key={duration}
                              onClick={() => showResults({ ...query, service: id, duration })}
                            >
                              {duration} phút <b>{money(price(id, query.mode, duration))}</b>
                              <ChevronRight />
                            </button>
                          ))}
                        </div>
                      ),
                  )}
                </>
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
