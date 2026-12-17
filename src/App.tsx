import {LinkedOrder,useLinkedOrder,orderId} from '../src/LinkedOrder'
import { ReturnVisit, returnSearch } from './ReturnVisit'
import { Ratings, SavedTechs, needsRating, useFavoriteTechs } from './Reviews'
import { chooseLanguage, languages, language } from './i18n'
import { t, dayLabel } from './i18n'
import { Highlands } from './Highlands'
import { House,UserRound } from 'lucide-react'
import { ServiceDetails } from './ServiceDetails'
import { ServiceCatalog } from './ServiceCatalog'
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
  MapPin,
  MessageCircle,
  ReceiptText,
} from 'lucide-react'
import {
  areas,
  catalog,
  dateOptions,
  firstDay,
  money,
  price,
  services,
  serviceAvailable,
  type Booking,
  type Search,
} from './booking'
import { Finder, Modal, Picker, Switch, titles, type Field } from './Controls'
import { groupSlotFits,type Slot, Guide, History, Results, Checkout, Cancel, Receipt } from './Schedule'
import { Auth } from './Auth'
import {MemberPanel,forget} from './Club'
import { EmailForm } from './EmailForm'
import { Waitlist } from './Waitlist'
import { imageUrl, ServiceImage } from './Media'
import { api, currentSession, persist, LoginRequired, type Session } from './api'

import { Policies } from './Policies'
import { Phone, stopPhone } from './Phone'
const headings = {
  rate: 'Đánh giá buổi massage',
  details: 'Chi tiết dịch vụ',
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
  const localSpa = catalog.spas.find(s=>s.accepting!==false&&s.staffed&&s.services.some(id=>serviceAvailable(services[id],'spa')))
  const mode = !localSpa && services.some((s) => serviceAvailable(s, 'home')) ? 'home' : 'spa'
  const featured = services.findIndex((s) => serviceAvailable(s, mode) && s.featured && s.category === 'Massage body')
  const firstFeatured = services.findIndex((s) => serviceAvailable(s, mode) && s.featured)
  const preferred = featured >= 0 ? featured : firstFeatured >= 0 ? firstFeatured : services.findIndex((s) => serviceAvailable(s, mode))
  const service = localSpa && !localSpa.services.includes(preferred)
    ? localSpa.services.find(id=>serviceAvailable(services[id],'spa'))! : preferred
  return {
    mode,
    area: catalog.areas.find(a=>a.id===localSpa?.area)?.name ?? areas[0],
    service,
    partySize: services[service]?.unit === 'cặp' ? 2 : 1,
    duration: services[service]?.minutes[0] ?? 0,
    day: '',
    hour: '',
  }
}
function changed(query: Search, patch: Partial<Search>) {
  const next = { ...query, ...patch }
  if (!serviceAvailable(services[next.service], next.mode))
    next.service = services.findIndex((s) => serviceAvailable(s, next.mode))
  if (services[next.service]?.unit === 'cặp') next.partySize = 2
  else if (services[query.service]?.unit === 'cặp') next.partySize = 1
  if (!areas.includes(next.area)) next.area = areas[0]
  if (next.mode !== query.mode || next.area !== query.area || next.service !== query.service)
    {
      delete next.spaId
      delete next.preferredId
      delete next.preferredName
    }
  delete next.techId
  delete next.techName
  if (!services[next.service]?.minutes.includes(next.duration))
    next.duration = services[next.service]?.minutes[0] ?? 0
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
import { Legacy } from './Legacy'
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
  const [locale, setLocale] = useState(language)
  useEffect(() => {
    document.title = catalog.brand + t(' — Đặt massage tại nhà và tại spa')
  }, [locale])
  const { theme } = catalog
  const classic = (theme.headline==='Hãy để chúng tôi'&&theme.emphasis==='chăm sóc bạn!') || (theme.headline==='Massage thư giãn'&&theme.emphasis==='theo cách của bạn')
  const canSearch = services.some((item) => item.active) && areas.length > 0
  const [now, setNow] = useState(Date.now)
  const dates = dateOptions(now)
  const [view, setView] = useState<View | null>(() =>
    new URLSearchParams(location.search).has('chat')
      ? 'chat'
      : (new URLSearchParams(location.search).has('history')||new URLSearchParams(location.search).has('ref'))
        ? 'history'
        : null,
  )
  const [target,focusOrder]=useLinkedOrder()
  const rebookTarget = useRef(new URLSearchParams(location.search).get('rebook'))
  const [restoring,restoreDraft]=useState(false)
  const [query, setQuery] = useState(initial)
  const modeHasServices = services.some((item) => serviceAvailable(item, query.mode))
  const [draft, setDraft] = useState(initial)
  const [favorite, setFavorite] = useState<number[]>([])
  const [savingFavorite, setSavingFavorite] = useState(false)
  const favoriteVersion = useRef(0)
  const [session, setSession] = useState<Session | null>(currentSession)
  const [showCard,expandCard]=useState(false)
  const openCard=()=>{expandCard(true);focusOrder('');setView('history')}
  const [bookings, setBookings] = useState<Booking[]>([])
  const [syncId,syncNow]=useState(0)
  const [network,setNetwork]=useState(navigator.onLine?'':'offline')
  const favoriteTechs = useFavoriteTechs(session,syncId)
  const [prompt,setPrompt]=useState<Booking>()
  const prompted=useRef(new Set<string>())
  const checkedAt=useRef(0)
  useEffect(()=>{
    if(!session?.email || view) return
    let active=true, fetching=false
    const check=async()=>{
      if(fetching || document.visibilityState!=='visible' || Date.now()-checkedAt.current<60000)return
      fetching=true
      try {
        const rows=await api<Booking[]>('/bookings',session)
        if(!active)return
        setBookings(rows)
        checkedAt.current=Date.now()
        const b=rows.filter(needsRating).sort((a,b)=>b.paidAt!-a.paidAt!)[0]
        if(!b || prompted.current.has(b.id))return
        const key='tn-spa:review:'+b.id
        try {
          if(localStorage.getItem(key))return
          localStorage.setItem(key,'shown')
        }catch { /* The in-memory set still prevents repeated prompts. */ }
        prompted.current.add(b.id)
        setPrompt(b)
        setView(current=>current ?? 'rate')
      }catch { /* Booking history remains available on demand. */ }
      finally {fetching=false}
    }
    void check()
    window.addEventListener('focus',check)
    const timer=setInterval(check,180000)
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',check)}
  },[session,view])
  const [chatDraft, setChatDraft] = useState('')
  function chatAbout(b: Booking) {
    setChatDraft(t('Tôi muốn hỏi về lịch #') + b.id.slice(0, 8).toUpperCase() + t(' ngày ') + b.day + t(' lúc ') + b.hour + '. ')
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
      if (typeof e.data?.rebook === 'string' && !['review', 'cancel'].includes(view || '')) {
        focusOrder('')
        rebookTarget.current = e.data.rebook
        setView('history')
        setRefresh(n => n + 1)
      }
      if ((orderId(e.data?.booking)||e.data === 'open-appointments') && !['review', 'cancel'].includes(view || '')) {
        focusOrder(orderId(e.data?.booking))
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
        if (current === favoriteVersion.current) setMessage(t('Chưa tải được dịch vụ yêu thích.'))
      })
      .finally(() => {
        if (current === favoriteVersion.current) setSavingFavorite(false)
      })
    return () => {
      favoriteVersion.current++
    }
  }, [session,syncId])
  useEffect(()=>{
    let seq=0
    const offline=()=>{seq++;setNetwork('offline')}
    const refreshData=async()=>{
      if(!navigator.onLine)return offline()
      const id=++seq
      setNetwork('checking')
      try{
        const [rows,availability]=await Promise.all([
          session?api<Booking[]>('/bookings',session):Promise.resolve([]),
          view==='review'?api<{version:number;slots:Slot[]}>('/availability',null,query):api('/health',null).then(()=>null)
        ])
        if(id!==seq)return
        if(availability && (availability.version!==catalog.version || !availability.slots.some(s=>
          s.hour===query.hour && groupSlotFits(s,query.partySize??1,query.mode) &&
          s.options.some(o=>(query.techId==null || query.techId===o.techId) && (query.spaId==null || query.spaId===o.spaId))))){
          setView('history')
          setMessage(t('Giờ này không còn trống. Hãy kiểm tra lịch trước khi đặt lại.'))
        }
        setBookings(rows)
        syncNow(n=>n+1)
        setRefresh(n=>n+1)
        setNetwork('')
      }catch{if(id===seq)setNetwork('retry')}
    }
    const focus=()=>{if(navigator.onLine && !savingFavorite)syncNow(n=>n+1)}
    window.addEventListener('offline',offline)
    window.addEventListener('online',refreshData)
    window.addEventListener('focus',focus)
    if(network && navigator.onLine && network!=='retry')void refreshData()
    return ()=>{
      seq++
      window.removeEventListener('offline',offline)
      window.removeEventListener('online',refreshData)
      window.removeEventListener('focus',focus)
    }
  },[session,view,query,savingFavorite])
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
    if(!next)focusOrder('')
    checkedAt.current=0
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
        if (ignore) return
        setBookings(rows)
        if (rebookTarget.current) {
          const booking = rows.find(b => b.id === rebookTarget.current)
          rebookTarget.current = null
          const url = new URL(location.href)
          url.searchParams.delete('rebook')
          window.history.replaceState(window.history.state, '', url)
          const search = booking && returnSearch(booking)
          if (search) showResults(search)
          else setMessage(t('Không còn lịch phù hợp tại tiệm này.'))
        }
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
    if (!session?.expires) return
    const timer = setTimeout(
      () => {
        signIn(null)
        setView(null)
        setMessage(t('Phiên đã hết hạn. Hãy đăng nhập lại.'))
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
      setMessage(t('Đã thoát trên thiết bị. Phiên máy chủ sẽ tự hết hạn.'))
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
        setMessage(exists ? t('Đã bỏ khỏi yêu thích') : t('Đã lưu vào yêu thích'))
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
      setMessage(exists ? t('Đã bỏ khỏi yêu thích') : t('Đã lưu vào yêu thích'))
    } catch {
      setMessage(t('Không thể lưu lâu dài trên thiết bị này.'))
    }
  }
  function showDetails(value: Search) {
    setDraft(value)
    setView('details')
  }
  function choose(field: Field) {
    setDraft(query)
    setView(field)
  }
  function showResults(value = query,fromDraft=false) {
    restoreDraft(fromDraft)
    if (!canSearch) {
      setMessage(t('Spa chưa mở lịch đặt.'))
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
    if (!session || busy || network || !navigator.onLine) return
    setBusy(true)
    setError('')
    try {
      if (view === 'cancel' && selected) {
        await api('/bookings/' + selected.id + '/cancel', session, {})
        setView('history')
        setMessage(t('Đã hủy lịch hẹn'))
      } else if (payload) {
        const result = await api<Booking>('/bookings', session, payload)
        if(restoring)forget(session)
        restoreDraft(false)
        if((result as Booking&{series?:unknown}).series){
          setView('history')
          setMessage('Đã gửi chuỗi lịch. Mỗi buổi được duyệt riêng.')
          return
        }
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
    if (view === 'rate') setPrompt(undefined)
    if (view === 'results') setQuery(q=>({...q,preferredId:undefined,preferredName:undefined}))
    if (!busy) {
      expandCard(false)
      setView(null)
      setError('')
    }
  }
  const nav = (
    <>
      <a href="#top" onClick={close} aria-current="page">
        {t("Trang chủ")}
      </a>
      <a href="#dich-vu" onClick={close}>
        {t("Dịch vụ")}
      </a>
      {catalog.spas.length > 0 && <a href="#spa-lien-ket" onClick={close}>{t("Spa liên kết")}</a>}
      <button onClick={() => setView('history')}>{session ? t('Tài khoản') : t('Đăng nhập')}</button>
      <button onClick={() => setView('guide')}>{t("Cách đặt lịch")}</button>
      {view === 'menu' && (
        <button onClick={() => setView('phone')}>{t("Cài ứng dụng & thông báo")}</button>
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
      {network && <div role="alert" style={{position:'fixed',bottom:0,left:0,right:0,zIndex:99999,background:'#763416',color:'white',padding:'12px',textAlign:'center'}}>
        {network==='checking'?t('Đang kiểm tra lại lịch…'):t('Mất kết nối. Chưa thể gửi yêu cầu.')}
        {network==='retry' && <button onClick={()=>window.dispatchEvent(new Event('online'))}>{t('Thử lại')}</button>}
      </div>}
      <a className="skip-content" href="#noi-dung">{t("Đến phần đặt lịch")}</a>
      <header>
        <div className="wrap navbar">
          <Brand />
          <nav aria-label={t("Điều hướng chính")}>{nav}</nav>
          <div className="tools">
            <label className="locale-picker">
              <span className="locale-flag" aria-hidden="true">{languages[locale].flag}</span>
              <span className="locale-name" aria-hidden="true">{languages[locale].name}</span>
              <span className="locale-short" aria-hidden="true">{languages[locale].short}</span>
              <select aria-label={t('Ngôn ngữ')} value={locale} onChange={event => {
                chooseLanguage(event.target.value)
                setLocale(language)
              }}>
                {Object.entries(languages).map(([code, { flag, name }]) =>
                  <option key={code} lang={code} value={code}>{flag} {name}</option>
                )}
              </select>
            </label>
            <button
              className="icon"
              aria-label={t("Dịch vụ yêu thích")}
              onClick={() => setView('favorites')}
            >
              <Heart fill={favorite.length ? 'currentColor' : 'none'} />
            </button>
            <button
              className="outline"
              aria-label={t("Lịch hẹn của tôi")}
              onClick={() => setView('history')}
            >
              <CalendarDays />
              <span>{t("Lịch hẹn của tôi")}</span>
              {session && <i />}
            </button>
            <button aria-label={t("Mở menu")} className="icon mobile" onClick={() => setView('menu')}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      <main id="noi-dung">
        <section aria-label={t("Đặt lịch massage")} className="hero home-cover">
          <div className="wrap">
            <div className="intro">
              <div className="home-location">
                <MapPin aria-hidden="true" /> {catalog.city.split(',')[0]}
              </div>
              <h1>
                {t(classic?'Chạm vào':theme.headline)}
                {theme.emphasis && <><br /><em>{t(classic?'bình yên':theme.emphasis)}</em></>}
              </h1>
              {!classic&&<p>{[t(theme.intro),t(theme.note)].filter(Boolean).join(' · ')}</p>}
              {canSearch&&catalog.accepting&&<button className="primary begin" onClick={()=>choose('service')}>{t('Đặt lịch ngay')} <ArrowRight size={20}/></button>}
            </div>
            <div className="booking-strip">
              {canSearch && <Switch {...settings} />}
              {canSearch && modeHasServices ? <Finder query={query} today={dates[0]} choose={choose} search={() => showResults({ ...query, hour: '' })} /> : <p className="notice">{canSearch ? t('Chưa có dịch vụ tại hình thức này.') : t("Spa chưa mở lịch đặt.")}</p>}
            </div>
          </div>
        </section>
        <ServiceCatalog mode={query.mode} favorite={favorite} toggle={toggle} saving={savingFavorite}
          select={(id) => showDetails(changed(query, { service: id }))} />
        <Highlands query={query} session={session} book={showResults} today={dates[0]} ready={canSearch&&modeHasServices}
          rows={bookings} saved={()=>setView('favorites')} open={openCard} venue={(spaId, area, ids, duration) => {
          const next = changed(query, { mode: 'spa', area, service: ids.includes(query.service) ? query.service : ids[0], hour: '' })
          showResults({ ...next, spaId, duration: duration ?? next.duration })
        }} />
        {theme.benefits && (
          <section className="wrap benefits" aria-label={t("Tiện ích")}>
            <div>
              <BadgeCheck />
              <div>
                <b>{t("Chủ động chọn giờ")}</b>
                <small>{t("Theo dõi trạng thái đơn")}</small>
              </div>
            </div>
            <div>
              <ReceiptText />
              <div>
                <b>{t("Giá dự kiến")}</b>
                <small>{t("Xem trước giá, tip tùy chọn")}</small>
              </div>
            </div>
            <div>
              <CalendarCheck />
              <div>
                <b>{t("Hủy miễn phí")}</b>
                <small>{t("Trước giờ hẹn hơn")} {catalog.early} {t("phút")}</small>
              </div>
            </div>
          </section>
        )}
      </main>
      <div className="wrap install-entry">
        <button className="link" onClick={() => setView('phone')}>
          {t("Cài ứng dụng & thông báo")} <ChevronRight size={17} />
        </button>
      </div>
      {catalog.firebase && !view && (
        <button className="support-launch" onClick={() => setView('chat')}>
          <MessageCircle aria-hidden="true" size={20} />
          {t("Nhắn tin với spa")}
        </button>
      )}
      {!view && (
        <nav className="mobile-actions" aria-label={t("Thao tác nhanh")}>
          <a href="#top"><House/>{t('Trang chủ')}</a>
          <a href="#dich-vu"><Flower2 />{t("Dịch vụ")}</a>
          <button onClick={() => setView('history')}><CalendarDays />{t("Lịch của tôi")}</button>
          <button onClick={openCard}><UserRound/>{t('Tài khoản')}</button>
          {catalog.firebase && <button onClick={() => setView('chat')}><MessageCircle />{t("Nhắn tin")}</button>}
        </nav>
      )}
      <footer>
        <div className="wrap">
          <Brand />
          <button className="link" onClick={() => setView('policies')}>
            {t("Điều khoản và chính sách")}
          </button>
          <span>
            {catalog.city} ·{' '}
            {catalog.phone && <a href={'tel:' + catalog.phone}>{catalog.phone} · </a>}{t("Lịch cần được xác nhận")}
          </span>
          <button className="link" onClick={() => setView('guide')}>
            {t("Cách đặt lịch")} <ChevronRight />
          </button>
        </div>
      </footer>
      {!view && toast}
      {view && (
        <Modal
          title={
            !session && (view === 'history' || view === 'review')
              ? catalog.firebase
                ? t('Tài khoản của bạn')
                : t('Đăng nhập bằng OTP')
              : t(headings[view])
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
          {view === 'details' && <ServiceDetails value={draft} book={() => showResults(draft)} />}
          {view === 'rate' && prompt && session && <>
            <p>{prompt.day.split('-').reverse().join('/')} · {prompt.hour}</p>
            <ReturnVisit key={prompt.id} b={prompt} session={session} book={showResults} notifications={() => setView('phone')} />
            <Ratings b={prompt} session={session} favorites={favoriteTechs} book={showResults}/>
            <button className="outline" onClick={close}>{t('Đóng')}</button>
          </>}
          {view === 'chat' &&
            (session?.email ? (
              <Support
                key={session.id}
                embedded
                initialDraft={chatDraft}
                request={(path, body) => api(path, session, body)}
              />
            ) : (
              <p>{t("Đăng nhập bằng email đã xác minh để nhắn tin trực tiếp với spa.")}</p>
            ))}
          {view === 'menu' && <nav aria-label={t("Điều hướng chính")}>{nav}</nav>}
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
                      {t(services[query.service].name)} · {query.duration} {t("phút")}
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
            <Checkout fromDraft={restoring} booking={query} today={dates[0]} session={session} send={save} busy={busy || !!network} error={error} />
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
                  {t("Tải lại")}
                </button>
                <button className="link" disabled={busy} onClick={logout}>
                  {t("Đăng xuất")}
                </button>
              </div>
              {session.email && (
                <button className="link" onClick={() => setView('phone')}>
                  {t("Cài ứng dụng & thông báo")}
                </button>
              )}
              {catalog.firebase&&session.email&&!target&&<MemberPanel expanded={showCard} session={session} key={'club'+session.id} book={b=>showResults(b,true)}/>}
              {session.email && <Legacy session={session} key={session.id} done={()=>setRefresh(n=>n+1)}/>}
              {!loading&&<LinkedOrder id={target} rows={bookings} clear={()=>focusOrder('')}/>}
              {!target&&<SavedTechs favorites={favoriteTechs} book={showResults}/>}
              {!target && catalog.bookingExtras && session.email && <Waitlist session={session} />}
              {loading ? (
                <p role="status">{t("Đang tải lịch…")}</p>
              ) : error ? (
                <p role="alert" className="warning">
                  {error}
                </p>
              ) : (
                target&&!bookings.some(b=>b.id===target)?null:<History notifications={() => setView('phone')} favorites={favoriteTechs}
                  contact={session.email ? chatAbout : undefined}
                  bookings={target?bookings.filter(b=>b.id===target):bookings}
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
              {view === 'favorites' && <SavedTechs favorites={favoriteTechs} book={showResults}/>}
              {view === 'favorites' && !favorite.some((id) => serviceAvailable(services[id], query.mode)) ? (
                <div className="empty">
                  <Heart />
                  <h3>{t("Chưa có dịch vụ yêu thích")}</h3>
                  <p>{t("Chọn hình trái tim trên dịch vụ bạn muốn lưu.")}</p>
                  <button className="primary" onClick={() => setView('all')}>
                    {t("Khám phá dịch vụ")}
                  </button>
                </div>
              ) : (
                <>
                  {canSearch && <Switch {...settings} />}
                  {services.map(
                    (s, id) =>
                      serviceAvailable(s, query.mode) &&
                      (view === 'all' || favorite.includes(id)) && (
                        <div key={id} className="catalog">
                          <div className="service-title">
                            <ServiceImage id={id} />
                            <b>{t(s.name)}</b>
                            <button
                              className="icon"
                              aria-label={t('Yêu thích ') + t(s.name)}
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
                              onClick={() => showDetails(changed(query, { service: id, duration }))}
                            >
                              {duration} {t("phút")} <b>{money(price(id, query.mode, duration))}</b>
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
