import { Support } from './Support'
import { useEffect, useState, useRef } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock3,
  Heart,
  Flower2,
  Menu,
  MessageCircle,
  ReceiptText,
} from 'lucide-react'
import {
  areas,
  catalog,
  dateOptions,
  dayLabel,
  firstDay,
  money,
  price,
  services,
  type Booking,
  type Search,
} from './booking'
import { Finder, Modal, Picker, Switch, titles, type Field } from './Controls'
import { Guide, History, Results, Checkout, Cancel, Receipt } from './Schedule'
import { Auth } from './Auth'
import { EmailForm } from './EmailForm'
import { LinkHistory } from './LinkHistory'
import { Waitlist } from './Waitlist'
import { imageUrl, ServiceImage } from './Media'
import { api, currentSession, persist, LoginRequired, type Session } from './api'

import { Policies } from './Policies'
import { Phone, stopPhone } from './Phone'
const headings = {
  chat: 'Nhắn tin với spa',
  phone: 'Cài ứng dụng & thông báo',
  policies: 'Điều khoản và chính sách',
  ...titles,
  results: 'Chọn giờ hẹn',
  review: 'Kiểm tra lịch hẹn',
  booked: 'Đã nhận yêu cầu',
  history: 'Lịch hẹn của tôi',
  cancel: 'Hủy lịch hẹn?',
  favorites: 'Dịch vụ yêu thích',
  menu: 'Khám phá',
  guide: 'Cách đặt lịch',
  all: 'Tất cả dịch vụ',
}
type View = keyof typeof headings
function initial(): Search {
  const service = services.findIndex((s) => s.active)
  return {
    mode: 'home',
    area: areas[0],
    service,
    duration: services[service]?.minutes[0] ?? 0,
    day: '',
    hour: '',
  }
}
function changed(query: Search, patch: Partial<Search>) {
  const next = { ...query, ...patch }
  if (!services[next.service]?.active) next.service = initial().service
  if (!areas.includes(next.area)) next.area = areas[0]
  if (next.mode !== query.mode || next.area !== query.area || next.service !== query.service)
    delete next.spaId
  delete next.techId
  delete next.techName
  if (!services[next.service].minutes.includes(next.duration))
    next.duration = services[next.service].minutes[0]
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
const saved = 'familybox:favorites:v1'
function Brand() {
  const fallback = import.meta.env.BASE_URL + 'lotus.svg'
  return (
    <a className="brand" href="#top">
      <img
        src={imageUrl(catalog.theme.logo) || fallback}
        alt=""
        onError={(event) => {
          if (event.currentTarget.getAttribute('src') !== fallback)
            event.currentTarget.src = fallback
        }}
      />
      <span>{catalog.brand}</span>
    </a>
  )
}
export default function App() {
  const { theme } = catalog
  const canSearch = services.some((item) => item.active) && areas.length > 0
  const [now, setNow] = useState(Date.now)
  const dates = dateOptions(now)
  const [view, setView] = useState<View | null>(() =>
    new URLSearchParams(location.search).has('chat')
      ? 'chat'
      : new URLSearchParams(location.search).has('history')
        ? 'history'
        : null,
  )
  const [query, setQuery] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [favorite, setFavorite] = useState<number[]>([])
  const [savingFavorite, setSavingFavorite] = useState(false)
  const favoriteVersion = useRef(0)
  const [session, setSession] = useState<Session | null>(currentSession)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [chatDraft, setChatDraft] = useState('')
  function chatAbout(b: Booking) {
    setChatDraft('Tôi muốn hỏi về lịch #' + b.id.slice(0, 8).toUpperCase() + ' ngày ' + b.day + ' lúc ' + b.hour + '. ')
    setView('chat')
  }
  useEffect(() => { if (view !== 'chat') setChatDraft('') }, [view])
  const [selected, setSelected] = useState<Booking>()
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const phoneApi = (body?: object) =>
    api<{ active?: boolean; publicKey?: string }>('/push', session, body)
  useEffect(() => {
    const show = (e: MessageEvent) => {
      if (e.data === 'open-appointments' && !['review', 'cancel'].includes(view || '')) {
        setView('history')
        setRefresh((n) => n + 1)
      }
    }
    navigator.serviceWorker?.addEventListener('message', show)
    return () => navigator.serviceWorker?.removeEventListener('message', show)
  }, [view])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (view) return
    let active = true
    const update = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const data = await api<{ version: number }>('/catalog', null)
        if (
          active &&
          (data.version !== catalog.version || 'firebase' in data !== !!catalog.firebase)
        )
          window.location.reload()
      } catch {
        /* Keep the existing catalog while offline. Server validates each request. */
      }
    }
    const timer = setInterval(update, 30000)
    window.addEventListener('focus', update)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', update)
    }
  }, [view])
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    const current = ++favoriteVersion.current
    const sync = () => setFavorite(readList<number>(saved).filter((id) => services[id]?.active))
    if (!session?.email) {
      sync()
      setSavingFavorite(false)
      window.addEventListener('storage', sync)
      return () => window.removeEventListener('storage', sync)
    }
    setFavorite([])
    setSavingFavorite(true)
    api<number[]>('/favorites', session)
      .then((ids) => {
        if (current === favoriteVersion.current)
          setFavorite(ids.filter((id) => services[id]?.active))
      })
      .catch(() => {
        if (current === favoriteVersion.current) setMessage('Chưa tải được dịch vụ yêu thích.')
      })
      .finally(() => {
        if (current === favoriteVersion.current) setSavingFavorite(false)
      })
    return () => {
      favoriteVersion.current++
    }
  }, [session])
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 2500)
      return () => clearTimeout(timer)
    }
  }, [message])
  useEffect(() => {
    if (query.day && query.day < dates[0]) setQuery((q) => ({ ...q, day: '', hour: '' }))
  }, [dates[0], query.day])
  function signIn(next: Session | null) {
    persist(next)
    setSession(next)
    setBookings([])
    setSelected(undefined)
    setError('')
    setLoading(true)
  }
  function fail(e: unknown) {
    if (e instanceof LoginRequired) {
      signIn(null)
      setMessage(e.message)
      if (view === 'cancel') setView('history')
    } else setError((e as Error).message)
  }
  useEffect(() => {
    if (!session || view !== 'history') return
    let ignore = false
    setLoading(true)
    setError('')
    api<Booking[]>('/bookings', session)
      .then((rows) => {
        if (!ignore) setBookings(rows)
      })
      .catch((e) => {
        if (!ignore) fail(e)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [session, view, refresh])
  useEffect(() => {
    if (!session) return
    const timer = setTimeout(
      () => {
        signIn(null)
        setView(null)
        setMessage('Phiên đã hết hạn. Hãy đăng nhập lại.')
      },
      Math.max(0, session.expires - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [session])
  async function logout() {
    if (busy) return
    setBusy(true)
    try {
      if (session?.email) await stopPhone(phoneApi).catch(() => {})
      await api('/logout', session, {})
    } catch {
      setMessage('Đã thoát trên thiết bị. Phiên máy chủ sẽ tự hết hạn.')
    } finally {
      signIn(null)
      setBusy(false)
      setView(null)
    }
  }
  async function toggle(index: number) {
    if (savingFavorite) return
    const exists = favorite.includes(index)
    if (session?.email) {
      const current = favoriteVersion.current
      setSavingFavorite(true)
      try {
        const next = await api<number[]>('/favorites', session, {
          service: index,
          enabled: !exists,
        })
        if (current !== favoriteVersion.current) return
        setFavorite(next.filter((id) => services[id]?.active))
        setMessage(exists ? 'Đã bỏ khỏi yêu thích' : 'Đã lưu vào yêu thích')
      } catch (e) {
        if (current === favoriteVersion.current) setMessage((e as Error).message)
      } finally {
        if (current === favoriteVersion.current) setSavingFavorite(false)
      }
      return
    }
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
    if (!canSearch) {
      setMessage('Spa chưa mở lịch đặt.')
      setView(null)
      return
    }
    const time = Date.now()
    setNow(time)
    const search = changed(value, {})
    setQuery({ ...search, day: search.day || firstDay(search, time) })
    setView('results')
  }
  async function save(payload?: object) {
    if (!session || busy) return
    setBusy(true)
    setError('')
    try {
      if (view === 'cancel' && selected) {
        await api('/bookings/' + selected.id + '/cancel', session, {})
        setView('history')
        setMessage('Đã hủy lịch hẹn')
      } else if (payload) {
        const result = await api<Booking>('/bookings', session, payload)
        setSelected(result)
        setView('booked')
      }
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }
  const settings = { query, update: (patch: Partial<Search>) => setQuery((q) => changed(q, patch)) }
  const close = () => {
    if (!busy) {
      setView(null)
      setError('')
    }
  }
  const nav = (
    <>
      <a href="#top" onClick={close} aria-current="page">
        Trang chủ
      </a>
      <a href="#dich-vu" onClick={close}>
        Dịch vụ
      </a>
      <button onClick={() => setView('history')}>{session ? 'Tài khoản' : 'Đăng nhập'}</button>
      <button onClick={() => setView('guide')}>Cách đặt lịch</button>
      {view === 'menu' && (
        <button onClick={() => setView('phone')}>Cài ứng dụng & thông báo</button>
      )}
    </>
  )
  const toast = message && (
    <div role="status" className="toast">
      {message}
    </div>
  )
  return (
    <div id="top">
      <a className="skip-content" href="#noi-dung">Đến phần đặt lịch</a>
      <header>
        <div className="wrap navbar">
          <Brand />
          <nav aria-label="Điều hướng chính">{nav}</nav>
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
              {session && <i />}
            </button>
            <button aria-label="Mở menu" className="icon mobile" onClick={() => setView('menu')}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main id="noi-dung">
        <section aria-label="Đặt lịch massage" className="hero">
          <div className="wrap">
            <div className="intro">
              <h1>
                {theme.headline}
                {theme.emphasis && (
                  <>
                    <br />
                    <em>{theme.emphasis}</em>
                  </>
                )}
              </h1>
              <p>
                {theme.intro && theme.intro + ' '}
                <span>
                  {theme.intro && 'ở '}
                  {catalog.city}.
                </span>
                {theme.note && (
                  <>
                    <br />
                    {theme.note}
                  </>
                )}
              </p>
              {canSearch && <Switch {...settings} />}
            </div>
            {canSearch ? <Finder query={query} today={dates[0]} choose={choose} search={() => showResults()} /> : <p className="notice">Spa chưa mở lịch đặt.</p>}
          </div>
        </section>
        <section className="wrap services" id="dich-vu">
          <div className="section-title">
            <h2>{theme.servicesTitle}</h2>
            <button className="link" onClick={() => setView('all')}>
              Xem tất cả <ArrowRight />
            </button>
          </div>
          <div className="cards">
            {services.map(
              (item, id) =>
                item.active && (
                  <article key={item.name} className="card">
                    <button
                      className="card-main"
                      onClick={() => showResults(changed(query, { service: id }))}
                    >
                      <ServiceImage id={id} />
                      <span className="card-body">
                        <b>{item.name}</b>
                        <span>
                          <Clock3 />
                          {item.minutes.length === 1
                            ? item.minutes[0]
                            : item.minutes[0] + '–' + item.minutes.at(-1)}{' '}
                          phút
                        </span>
                        <span>
                          Từ <strong>{money(Math.min(...item[query.mode]))}</strong>
                          <ArrowRight />
                        </span>
                      </span>
                    </button>
                    <button
                      className="heart"
                      aria-label={'Yêu thích ' + item.name}
                      disabled={savingFavorite}
                      aria-pressed={favorite.includes(id)}
                      onClick={() => toggle(id)}
                    >
                      <Heart fill={favorite.includes(id) ? 'currentColor' : 'none'} />
                    </button>
                  </article>
                ),
            )}
          </div>
        </section>
        {theme.benefits && (
          <section className="wrap benefits" aria-label="Tiện ích">
            <div>
              <BadgeCheck />
              <div>
                <b>Chủ động chọn giờ</b>
                <small>Theo dõi trạng thái đơn</small>
              </div>
            </div>
            <div>
              <ReceiptText />
              <div>
                <b>Giá dự kiến</b>
                <small>Xem trước giá, tip tùy chọn</small>
              </div>
            </div>
            <div>
              <CalendarCheck />
              <div>
                <b>Hủy miễn phí</b>
                <small>Trước giờ hẹn hơn {catalog.early} phút</small>
              </div>
            </div>
          </section>
        )}
      </main>
      <div className="wrap install-entry">
        <button className="link" onClick={() => setView('phone')}>
          Cài ứng dụng & thông báo <ChevronRight size={17} />
        </button>
      </div>
      {catalog.firebase && !view && (
        <button className="support-launch" onClick={() => setView('chat')}>
          <MessageCircle aria-hidden="true" size={20} />
          Nhắn tin với spa
        </button>
      )}
      {!view && (
        <nav className="mobile-actions" aria-label="Thao tác nhanh">
          <a href="#dich-vu"><Flower2 />Dịch vụ</a>
          <button onClick={() => setView('history')}><CalendarDays />Lịch của tôi</button>
          {catalog.firebase && <button onClick={() => setView('chat')}><MessageCircle />Nhắn tin</button>}
        </nav>
      )}
      <footer>
        <div className="wrap">
          <Brand />
          <button className="link" onClick={() => setView('policies')}>
            Điều khoản và chính sách
          </button>
          <span>
            {catalog.city} ·{' '}
            {catalog.phone && <a href={'tel:' + catalog.phone}>{catalog.phone} · </a>}Lịch cần được
            xác nhận
          </span>
          <button className="link" onClick={() => setView('guide')}>
            Cách đặt lịch <ChevronRight />
          </button>
        </div>
      </footer>
      {!view && toast}
      {view && (
        <Modal
          title={
            !session && (view === 'history' || view === 'review')
              ? catalog.firebase
                ? 'Tài khoản của bạn'
                : 'Đăng nhập bằng OTP'
              : headings[view]
          }
          close={close}
          back={
            busy
              ? undefined
              : view === 'review'
                ? () => {
                    settings.update({ hour: '' })
                    setView('results')
                  }
                : view === 'cancel'
                  ? () => setView('history')
                  : undefined
          }
        >
          {toast}
          {view === 'chat' &&
            (session?.email ? (
              <Support
                key={session.id}
                embedded
                initialDraft={chatDraft}
                request={(path, body) => api(path, session, body)}
              />
            ) : (
              <p>Đăng nhập bằng email đã xác minh để nhắn tin trực tiếp với spa.</p>
            ))}
          {view === 'menu' && <nav aria-label="Điều hướng chính">{nav}</nav>}
          {view === 'phone' && (
            <Phone call={session?.email ? phoneApi : undefined} login={() => setView('history')} />
          )}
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
              now={now}
              session={session}
              login={() => setView('history')}
              select={(b) => {
                setQuery(b)
                setView('review')
                setError('')
              }}
            />
          )}
          {(!session || (view === 'chat' && !session.email)) &&
            (view === 'review' || view === 'history' || view === 'chat') && (
              <>
                {view === 'review' && (
                  <div className="login-context">
                    <b>
                      {services[query.service].name} · {query.duration} phút
                    </b>
                    <span>
                      {dayLabel(query.day, dates[0])} · {query.hour} ·{' '}
                      {money(price(query.service, query.mode, query.duration, query.spaId))}
                    </span>
                  </div>
                )}
                {catalog.firebase ? (
                  <EmailForm
                    done={async (user) => {
                      const next = {
                        id: user.uid,
                        email: user.email!,
                        expires: Date.now() + 12 * 3600000,
                      }
                      await api('/identity', next, {})
                      signIn(next)
                    }}
                  />
                ) : (
                  <Auth done={signIn} />
                )}
              </>
            )}
          {session && view === 'review' && (
            <Checkout booking={query} today={dates[0]} session={session} send={save} busy={busy} error={error} />
          )}
          {selected && view === 'booked' && (
            <Receipt contact={session?.email ? chatAbout : undefined} booking={selected} today={dates[0]} history={() => setView('history')} />
          )}
          {selected && view === 'cancel' && (
            <Cancel
              booking={selected}
              now={now}
              today={dates[0]}
              save={() => save()}
              busy={busy}
              error={error}
            />
          )}
          {session && view === 'history' && (
            <>
              <div className="account">
                <span>{session.email ?? session.id}</span>
                <button
                  className="link"
                  onClick={() => setRefresh((n) => n + 1)}
                  disabled={loading}
                >
                  Tải lại
                </button>
                <button className="link" disabled={busy} onClick={logout}>
                  Đăng xuất
                </button>
              </div>
              {session.email && (
                <button className="link" onClick={() => setView('phone')}>
                  Cài ứng dụng & thông báo
                </button>
              )}
              {session.email && (
                <LinkHistory session={session} refresh={() => setRefresh((n) => n + 1)} />
              )}
              {catalog.bookingExtras && session.email && <Waitlist session={session} />}
              {loading ? (
                <p role="status">Đang tải lịch…</p>
              ) : error ? (
                <p role="alert" className="warning">
                  {error}
                </p>
              ) : (
                <History
                  contact={session.email ? chatAbout : undefined}
                  bookings={bookings}
                  now={now}
                  today={dates[0]}
                  cancel={(b) => {
                    setSelected(b)
                    setView('cancel')
                    setError('')
                  }}
                  session={session}
                  refresh={() => setRefresh((n) => n + 1)}
                  rebook={showResults}
                  search={() => showResults()}
                />
              )}
            </>
          )}
          {view === 'policies' && <Policies />}
          {(view === 'all' || view === 'favorites') && (
            <>
              {view === 'favorites' && !favorite.some((id) => services[id]?.active) ? (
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
                  {canSearch && <Switch {...settings} />}
                  {services.map(
                    (s, id) =>
                      s.active &&
                      (view === 'all' || favorite.includes(id)) && (
                        <div key={id} className="catalog">
                          <div className="service-title">
                            <ServiceImage id={id} />
                            <b>{s.name}</b>
                            <button
                              className="icon"
                              aria-label={'Yêu thích ' + s.name}
                              disabled={savingFavorite}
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
