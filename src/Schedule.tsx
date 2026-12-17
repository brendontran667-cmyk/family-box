import {type Line,ExtraPicker,DraftButton,draftFor,ManageVisit} from './Club'
import {calendarEntry} from './personal'
import { TechnicianPhoto } from './TechnicianPhoto'
import { ReturnVisit, returnSearch } from './ReturnVisit'
import { Ratings, type useFavoriteTechs } from './Reviews'
import { language } from './i18n'
import { t, dayLabel, cancellationTerms } from './i18n'
import { BookingServices } from './BookingServices'
import './booking-panel.css'
import { TripMap } from './TripMap'
import { lazy, Suspense, useState, useEffect } from 'react'
import { imageUrl, ServiceImage } from './Media'
import { CalendarDays, CheckCircle2, CircleHelp, Clock3, MapPin, UserRound } from 'lucide-react'
import {
  areas,
  catalog,
  cancelCost,
  firstDay,
  locationLabel,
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
import { api, type Session } from './api'
import { Policies, ChangeTime } from './Policies'
type Option = {
  image?: string
  spaId: number | null
  techId: number | null
  name?: string
  years?: number
  bio?: string
  rating?: number
  count?: number
}
export type Slot = { hour: string; options: Option[] }
export function groupSlotFits(slot: Slot, size: number, mode: Search['mode']) {
  if (size <= 1) return true
  const bySpa = new Map<number | null, Set<number>>()
  for (const option of slot.options) {
    if (option.techId == null) continue
    const key = mode === 'spa' ? option.spaId : null
    const techs = bySpa.get(key) ?? new Set<number>()
    techs.add(option.techId)
    bySpa.set(key, techs)
  }
  return [...bySpa.entries()].some(([spaId, techs]) =>
    techs.size >= size &&
    (mode !== 'spa' || (catalog.spas.find((spa) => spa.id === spaId)?.rooms ?? 0) >= size),
  )
}
type BookingQuote = {
  basePrice: number
  promoCode: string
  promoDiscount: number
  pointsBalance: number
  pointsUsed: number
  pointsDiscount: number
  total: number
}
const Location = lazy(() => import('./Location'))

export function Results({
  query,
  update,
  dates,
  now,
  session,
  login,
  select,
}: Settings & {
  dates: string[]
  now: number
  session: Session | null
  login: () => void
  select: (value: Search) => void
}) {
  const [editingService, setEditingService] = useState(false)
  const [byPerson, setByPerson] = useState(false)
  const service = services[query.service]
  const [waitError, setWaitError] = useState('')
  const [waitSaved, setWaitSaved] = useState(false)
  const [waitBusy, setWaitBusy] = useState(false)
  const managed = catalog.managedStaff || (query.mode === 'spa' && catalog.managedSpas)
  const area = catalog.areas.find((a) => a.name === query.area)!
  const spas = catalog.spas.filter((s) => s.accepting!==false && s.area === area.id && s.services.includes(query.service))
  const needSpa = query.mode === 'spa' && catalog.managedSpas && query.spaId == null
  useEffect(() => {
    if (needSpa && spas.length === 1) update({ spaId: spas[0].id })
  }, [needSpa, spas.length])
  const [data, setData] = useState<{ key: string; slots: Slot[]; error?: string }>()
  const key = JSON.stringify(query)
  useEffect(() => { setWaitSaved(false); setWaitError('') }, [key])
  useEffect(() => {
    if (!managed || !catalog.accepting || needSpa) return
    let active = true
    const load = () =>
      api<{ version: number; slots: Slot[] }>('/availability', null, JSON.parse(key))
        .then((result) => {
          if (!active) return
          if (result.version !== catalog.version)
            throw new Error(t('Bảng dịch vụ đã thay đổi. Vui lòng tải lại trang.'))
          setData({ key, slots: result.slots })
        })
        .catch((e) => {
          if (active) setData({ key, slots: [], error: e.message })
        })
    void load()
    window.addEventListener('online',load)
    const timer = setInterval(load, 20000)
    return () => {
      active = false
      window.removeEventListener('online',load)
      clearInterval(timer)
    }
  }, [key, managed, needSpa])
  const current = data?.key === key ? data : null
  const groupSize = query.partySize ?? 1
  const preferred = query.preferredId
  const times = managed
    ? (current?.slots.filter((s) => groupSlotFits(s, groupSize, query.mode) && (preferred==null || s.options.some(o=>o.techId===preferred))).map((s) => s.hour) ?? [])
    : slots(query, now)
  const choose = (hour: string, option?: Option) => {
    if(preferred!=null){
      option=current?.slots.find(s=>s.hour===hour)?.options.find(o=>o.techId===preferred)
      if(!option) return
    }
    const spaId =
      option?.spaId ??
      query.spaId ??
      current?.slots.find((s) => s.hour === hour)?.options[0]?.spaId ??
      undefined
    select({ ...query, hour, spaId, techId: option?.techId ?? undefined, techName: option?.name })
  }
  const people = new Map<number, Option>()
  current?.slots.forEach((s) =>
    s.options.forEach((o) => {
      if (o.techId != null) people.set(o.techId, o)
    }),
  )
  const total = price(query.service, query.mode, query.duration, query.spaId, groupSize)
  const nextDay = managed
    ? dates[(dates.indexOf(query.day) + 1) % dates.length]
    : firstDay({ ...query, hour: '' }, now)
  const otherMode = query.mode === 'home' ? 'spa' : 'home'
  const alternative = !times.length && slots({ ...query, mode: otherMode }, now).length > 0
  return (
    <div className="booking-panel">
      <section className="booking-config" aria-label={t("Thông tin lịch hẹn")}>
        <div className="booking-current">
          <div className="booking-current-heading">
            <small>{t(service.category) || t('Dịch vụ đã chọn')}</small>
            <button className="booking-edit" aria-expanded={editingService}
              onClick={() => setEditingService(!editingService)}>{editingService ? t('Đóng danh sách') : t('Đổi dịch vụ')}</button>
          </div>
          <h3>{t(service.name)}</h3>
          <span>{service.estimatedDuration ? t('Dự kiến ') : ''}{query.duration} {t("phút")}</span>
          {service.description && service.description !== service.name && <details>
            <summary>{t("Chi tiết dịch vụ")}</summary><p>{t(service.description)}</p>
          </details>}
        </div>
        {editingService && <BookingServices query={query} update={patch => {
          update(patch)
          setEditingService(false)
        }}/>}
      <div className="booking-fields">
      <h3>{t("Địa điểm")}</h3>
      <Switch query={query} update={update} />
      <div className="booking-area">
        <label>
          {t("Khu vực")}
          <select value={query.area} onChange={(e) => update({ area: e.target.value as Area })}>
            {areas.map((area) => (
              <option key={area}>{area}</option>
            ))}
          </select>
        </label>
      </div>
      {query.mode === 'spa' && catalog.managedSpas && (
        <div className="spa-picker">
          <label>
            {t("Chọn spa")}
            <select
              value={query.spaId ?? ''}
              onChange={(e) =>
                update({ spaId: e.target.value === '' ? undefined : +e.target.value, preferredId: undefined, preferredName: undefined })
              }
            >
              <option value="" disabled>
                {t("Chọn tiệm trong khu vực")}
              </option>
              {spas.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {money(price(query.service, query.mode, query.duration, s.id, groupSize))} ·{' '}
                  {s.address}
                </option>
              ))}
            </select>
          </label>
          {spas
            .filter((s) => s.id === query.spaId)
            .map((s) => (
              <div key={s.id} className="tech spa-details">
                {s.staffed === false && <p>{t("Chưa có KTV được phân công tại tiệm.")}</p>}
                {imageUrl(s.image) && (
                  <img
                    src={imageUrl(s.image)}
                    alt={s.name}
                    onError={(e) => {
                      e.currentTarget.hidden = true
                    }}
                  />
                )}
                <small>
                  {s.address} · {s.open} – {s.close}
                </small>
              </div>
            ))}
        </div>
      )}
      {service.minutes.length > 1 && <>
        <h3>{t("Thời lượng")}</h3>
        <Duration query={query} update={update} />
      </>}
      {service.unit === 'cặp' && <p><strong>{t("2 khách")}</strong> {t("· Giá trọn gói cho cả cặp")}</p>}
      {service.unit !== 'cặp' && catalog.bookingExtras && catalog.managedStaff && (
        <fieldset className="booking-party">
          <legend>{t("Số khách cùng đặt")}</legend>
          <div>{[1, 2, 3, 4].map(size => <button key={size} aria-pressed={groupSize === size}
            onClick={() => update({ partySize: size, techId: undefined, techName: undefined })}>
            {size} {t("khách")}
          </button>)}</div>
        </fieldset>
      )}
      <When
        query={query}
        update={(patch) =>
          update({ ...patch, day: patch.day === '' ? dates[0] : (patch.day ?? query.day) })
        }
        dates={dates}
      />
      </div>
      <div className="booking-total">
        <span>{t("Tổng dự kiến")}<small>{groupSize} {t("khách ·")} {t(modes[query.mode])}</small></span>
        <strong>{needSpa ? t('Chọn tiệm để xem giá') : money(total)}</strong>
      </div>
      </section>
      {preferred!=null && <div className="notice"><b>{t('Kỹ thuật viên')} · {query.preferredName}</b>
        <button className="link" onClick={()=>{setByPerson(false);update({preferredId:undefined,preferredName:undefined})}}>{t('Xem tất cả KTV')}</button>
      </div>}
      <section className="booking-times"  aria-label={t("Lịch trống")}>
      <div className="booking-day"><CalendarDays size={20}/><h3>{dayLabel(query.day || dates[0], dates[0])}</h3></div>
      {!catalog.accepting ? (
        <p className="notice">{t("Đang tạm ngừng nhận lịch.")}</p>
      ) : needSpa ? (
        <p className="notice">
          {spas.length
            ? t('Chọn tiệm để xem giá và giờ trống.')
            : t('Chưa có tiệm phù hợp trong khu vực. Hãy đổi khu vực hoặc chọn tại nhà.')}
        </p>
      ) : managed && !current ? (
        <p role="status">{t("Đang kiểm tra ca làm…")}</p>
      ) : current?.error ? (
        <p role="alert" className="warning">
          {t(current.error)}
        </p>
      ) : times.length > 0 ? (
        <>
          {preferred==null && groupSize === 1 && people.size > 0 && <div className="booking-tabs" role="group" aria-label={t("Cách chọn giờ")}>
            <button aria-pressed={!byPerson} onClick={() => setByPerson(false)}>{t("Theo giờ")}</button>
            <button aria-pressed={byPerson} onClick={() => setByPerson(true)}>{t("Theo kỹ thuật viên")}</button>
          </div>}
          {groupSize > 1 && <p>{t("Mỗi khách có một kỹ thuật viên riêng. Chọn một giờ chung cho cả nhóm.")}</p>}
          {(preferred!=null || groupSize > 1 || !byPerson || !people.size) && <>
            <h4>{t("Giờ còn trống")}</h4>
            <div className="pills">{times.map(hour => <button key={hour}
              aria-label={t('Chọn lúc ') + hour} onClick={() => choose(hour)}>{hour}</button>)}</div>
            <small>{t("Spa xác nhận sau khi bạn gửi yêu cầu đặt lịch.")}</small>
          </>}
          {preferred==null && groupSize === 1 && byPerson && Array.from(people.values()).map((o) => (
            <article key={o.techId} className="appointment">
              <div className="tech">
                <TechnicianPhoto name={o.name || t('Kỹ thuật viên')} image={o.image} />
                <div>
                  <strong>{o.name}</strong>
                  <small>
                    {o.years ? o.years + t(' năm kinh nghiệm') : t('Có ca phù hợp')}
                    {o.rating ? ' · ★ ' + o.rating + ' (' + o.count + ')' : ''}
                  </small>
                </div>
              </div>
              {o.bio && !o.bio.startsWith('Dịch vụ phụ trách · ') && <details>
                <summary>{t("Giới thiệu")}</summary><p>{o.bio}</p>
              </details>}
              <small className="availability-label">{t("Giờ còn trống")}</small>
              <div className="pills">
                {current?.slots.map((slot) => {
                  const choice = slot.options.find((x) => x.techId === o.techId)
                  return (
                    choice && (
                      <button
                        key={slot.hour}
                        aria-label={o.name + t(' lúc ') + slot.hour}
                        onClick={() => choose(slot.hour, choice)}
                      >
                        {slot.hour}
                      </button>
                    )
                  )
                })}
              </div>
            </article>
          ))}
        </>
      ) : (
        <div className="empty" role="status">
          <CalendarDays />
          <h3>{t("Chưa có lịch phù hợp")}</h3>
          {catalog.phone && (
            <a className="link" href={'tel:' + catalog.phone}>
              {t("Gọi spa tìm giờ khác ·")} {catalog.phone}
            </a>
          )}
          <p>
            {t("Vui lòng đặt trước ít nhất")} {query.mode === 'home' ? catalog.homeLead : catalog.spaLead}{' '}
            {t("phút.")}
          </p>
          {!catalog.bookingExtras ? null : waitSaved ? (
            <p className="notice">{t("Đã thêm vào danh sách chờ. Mình sẽ báo khi có giờ phù hợp.")}</p>
          ) : session?.email ? (
            <button
              className="outline"
              disabled={waitBusy}
              onClick={async () => {
                setWaitBusy(true)
                setWaitError('')
                try {
                  await api('/waitlist', session, { ...query, techId: preferred ?? query.techId })
                  setWaitSaved(true)
                } catch (e) {
                  setWaitError((e as Error).message)
                } finally {
                  setWaitBusy(false)
                }
              }}
            >
              {waitBusy ? t('Đang thêm…') : t('Báo tôi khi có giờ trống')}
            </button>
          ) : (
            <button className="link" onClick={login}>
              {t("Đăng nhập để nhận báo khi có giờ")}
            </button>
          )}
          {waitError && <p className="warning" role="alert">{waitError}</p>}
          {alternative && (
            <button className="primary" onClick={() => update({ mode: otherMode })}>
              {t("Chuyển sang")} {t(modes[otherMode]).toLowerCase()}
            </button>
          )}
          <div>
            <button
              className={alternative ? 'link' : 'primary'}
              onClick={() => update({ day: nextDay, hour: '' })}
            >
              {t("Xem lịch")} {dayLabel(nextDay, dates[0]).toLowerCase()}
            </button>
          </div>
        </div>
      )}
      </section>
    </div>
  )
}
export function Summary({
  booking: b,
  today,
  priceOverride,
}: {
  booking: Search | Booking
  today: string
  priceOverride?: number
}) {
  const saved = 'id' in b ? b : null
  const spa = catalog.spas.find((s) => s.id === b.spaId)
  return (
    <div className="summary">
      <div className="service-title">
        <ServiceImage id={b.service} photo={saved?.photo} />
        <div>
          <b>{t(saved?.label || services[b.service]?.name)}</b>
          <small>
            {b.duration} {t("phút ·")} {t(modes[b.mode])}
          </small>
        </div>
      </div>
      <p>
        <CalendarDays />
        {dayLabel(b.day, today)} · {b.hour}
      </p>
      {((b.partySize ?? ('groupSize' in b ? b.groupSize : undefined)) ?? 1) > 1 && (
        <p><UserRound /> {b.partySize ?? ('groupSize' in b ? b.groupSize : undefined)} {t("khách · cùng dịch vụ và khung giờ")}</p>
      )}
      <p>
        <MapPin />
        {saved?.venue ||
          saved?.address ||
          saved?.requestedVenue ||
          (spa ? spa.name + ' · ' + spa.address : t(modes[b.mode]))}
        , {locationLabel(b.area, saved ? saved.city : catalog.city)}
      </p>
      {!saved?.technician && (b.techName || saved?.suggested) && (
        <p>
          <UserRound />
          {t("Đề xuất ·")} {b.techName || saved?.suggested}
        </p>
      )}
      {saved?.technician && !(saved.groupAssignments && saved.groupAssignments.length > 1) && (
        <p>
          <UserRound />
          {t("Kỹ thuật viên")} {saved.technician}
        </p>
      )}
      {saved?.groupAssignments && saved.groupAssignments.length > 1 && (
        <div className="group-assignment-list">
          <b>{t("Kỹ thuật viên trong nhóm")}</b>
          {saved.groupAssignments.map((member) => (
            <div key={member.techId}>
              {member.image && <img src={imageUrl(member.image)} alt="" />}
              <span>{member.name || t('Kỹ thuật viên')}{member.stage && ' · ' + stageLabel(member.stage)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="result-total">
        {t("Dự kiến")}
        <strong>{money(saved?.price ?? priceOverride ?? price(b.service, b.mode, b.duration, b.spaId, b.partySize))}</strong>
      </div>
      {saved?.promoCode && <p>{t("Mã")} {saved.promoCode} {t("· giảm")} {money(saved.promoDiscount ?? 0)}</p>}
      {saved?.pointsUsed ? <p>{t("Dùng")} {saved.pointsUsed} {t("điểm · giảm")} {money(saved.pointsDiscount ?? 0)}</p> : null}
      {saved?.pointsEarned ? <p>{t("Điểm nhận được")} {saved.pointsEarned}</p> : null}
    </div>
  )
}
export function Checkout({
  fromDraft,booking,
  today,
  session,
  send,
  busy,
  error,
}: {
  booking: Search
  today: string
  session: Session
  fromDraft?:boolean
  send: (data: object) => void
  busy: boolean
  error: string
}) {
  const [point, setPoint] = useState<Point | null>(null)
  const draft=fromDraft?draftFor(session):null
  const restore=catalog.bookingExtras&&draft&&draft.booking.service===booking.service&&draft.booking.mode===booking.mode&&draft.booking.spaId===booking.spaId&&draft.booking.duration===booking.duration&&(booking.partySize??1)===1?draft:null
  const [extras,X]=useState<Line[]>(()=>restore?.extras.filter(x=>services[x.service]?.minutes.includes(x.duration))??[])
  const [weeks,W]=useState(restore?.weeks??1)
  const [expanded,expand]=useState(extras.length>0||weeks>1)
  const combined=booking.duration+extras.reduce((n,x)=>n+x.duration,0)
  const basePrice = extras.reduce((n,x)=>n+price(x.service,booking.mode,x.duration,booking.spaId),0)+price(booking.service, booking.mode, booking.duration, booking.spaId, booking.partySize ?? 1)
  const [promoCode, setPromoCode] = useState('')
  const [pointsUse, setPointsUse] = useState(0)
  const [quote, setQuote] = useState<BookingQuote>()
  const [quoteError, setQuoteError] = useState('')
  const [quoting, setQuoting] = useState(false)
  const quoteKey = promoCode.trim().toUpperCase() + ':' + pointsUse
  useEffect(() => {
    let active = true
    if (!catalog.bookingExtras) return
    setQuote(undefined)
    setQuoteError('')
    api<BookingQuote>('/quote', session, {
      extras,
      ...booking,
      basePrice,
      promoCode: '',
      pointsUse: 0,
    })
      .then((value) => {
        if (active) setQuote(value)
      })
      .catch((e) => {
        if (active) setQuoteError(e.message)
      })
    return () => {
      active = false
    }
  }, [session, basePrice,extras])
  async function updateQuote() {
    setQuoting(true)
    setQuoteError('')
    try {
      const value = await api<BookingQuote>('/quote', session, {
        extras,
        ...booking,
        basePrice,
        promoCode,
        pointsUse,
      })
      setQuote(value)
      setPromoCode(value.promoCode)
      setPointsUse(value.pointsUsed)
    } catch (e) {
      setQuoteError((e as Error).message)
      setQuote(undefined)
    } finally {
      setQuoting(false)
    }
  }
  const [requestKey] = useState(() => crypto.randomUUID())
  return (
    <form
      className="entry"
      onSubmit={(event) => {
        event.preventDefault()
        if(weeks>1&&!confirm('Gửi '+weeks+' buổi hằng tuần, tổng '+money(basePrice*weeks)+'?'))return
        const data = new FormData(event.currentTarget)
        send({
          ...booking,
          requestKey,extras,weeks,
          reviewLocale:language,
          terms: data.get('terms'),
          version: catalog.version,
          name: data.get('name'),
          phone: data.get('phone'),
          address: data.get('address'),
          ...point,
          basePrice,
          price: quote?.total ?? basePrice,
          promoCode: quote?.promoCode ?? '',
          pointsUse: quote?.pointsUsed ?? 0,
        })
      }}
    >
      <Summary booking={booking} today={today} priceOverride={quote?.total??basePrice} />
      {weeks>1&&<p className="notice">{weeks} buổi · {money(weeks*basePrice)}</p>}
      {catalog.bookingExtras&&<><DraftButton session={session} booking={booking} extras={extras} weeks={weeks}/>
      {(booking.partySize??1)===1&&<details className="club" open={expanded} onToggle={e=>expand(e.currentTarget.open)}>
        <summary>{t("Ghép dịch vụ hoặc đặt hằng tuần")}</summary>
        <fieldset disabled={quoting||busy}>
        {weeks===1&&extras.length<4&&<ExtraPicker booking={booking} lines={extras} add={x=>X([...extras,x])}/>}
        {extras.map(x=><p key={x.service}>{services[x.service].name} · {x.duration} phút · {money(price(x.service,booking.mode,x.duration,booking.spaId))} <button type="button" className="link" onClick={()=>X(extras.filter(y=>x!==y))}>Bỏ</button></p>)}
        {extras.length>0?<p>Tổng {combined} phút · Cùng KTV, hủy cả buổi. Kiểm tra lịch khi gửi.</p>:<label>{t("Số buổi cùng giờ, cách nhau 7 ngày")}<select value={weeks} onChange={e=>{W(+e.target.value);setPointsUse(0);setPromoCode('');X([])}}>{[1,2,3,4,5,6,7,8].map(x=><option key={x}>{x}</option>)}</select></label>}
        {weeks>1&&<><p>{t("Mỗi buổi một dịch vụ, không dùng mã hoặc điểm. Duyệt và hủy từng buổi. Nếu trùng giờ sẽ không tạo cả chuỗi.")}</p>
        <p>{Array.from({length:weeks},(_,i)=>new Date(Date.parse(booking.day)+604800000*i).toLocaleDateString('vi-VN')).join(' · ')}</p><b>Tổng {money(basePrice*weeks)}</b></>}
        </fieldset></details>}</>}
      {catalog.bookingExtras && weeks===1 && <section className="discount-box" aria-label={t("Mã giảm giá và điểm thưởng")}>
        <h3>{t("Ưu đãi")}</h3>
        <label>
          {t("Mã khuyến mãi")}
          <input
            value={promoCode}
            onChange={(event) => setPromoCode(event.target.value.toUpperCase())}
            maxLength={24}
            placeholder={t("Nhập mã nếu có")}
          />
        </label>
        <label>
          {t("Điểm muốn dùng · đang có")} {quote?.pointsBalance ?? 0} {t("điểm")}
          <input
            type="number"
            min={0}
            max={quote?.pointsBalance ?? 0}
            step={100}
            value={pointsUse}
            onChange={(event) => setPointsUse(Number(event.target.value))}
          />
        </label>
        <button type="button" className="outline" disabled={quoting} onClick={updateQuote}>
          {quoting ? t('Đang tính…') : t('Áp dụng ưu đãi')}
        </button>
        {quote && quoteKey === quote.promoCode + ':' + quote.pointsUsed && (
          <p className="muted">
            {t("Giảm")} {money(quote.promoDiscount + quote.pointsDiscount)} {t("· Giá sau ưu đãi")} {money(quote.total)}
          </p>
        )}
        {quoteError && <p className="warning" role="alert">{quoteError}</p>}
      </section>}
      <label>
        {t("Họ và tên")}
        <input
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          placeholder={t("Tên người nhận dịch vụ")}
        />
      </label>
      <label>
        {t("Số điện thoại")}
        <input
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          maxLength={20}
          placeholder={t("Số di động để xác nhận lịch")}
        />
      </label>
      {booking.mode === 'home' ? (
        <>
          <label>
            {t("Địa chỉ tại")} {booking.area}
            <input
              name="address"
              required
              minLength={6}
              maxLength={200}
              autoComplete="street-address"
              placeholder={t("Số nhà, đường, phường, căn hộ")}
            />
          </label>
          <Suspense fallback={<p>{t("Đang tải bản đồ…")}</p>}>
            <Location area={booking.area} point={point} change={setPoint} />
          </Suspense>
        </>
      ) : (
        <p className="notice">
          {booking.spaId != null
            ? `${t("Yêu cầu đang gửi tới")} ${catalog.spas.find((spa) => spa.id === booking.spaId)?.name ?? t('tiệm đã chọn')}. ${catalog.brand} ${t("sẽ liên hệ xác nhận giờ trước khi chốt lịch.")}`
            : `${catalog.brand} ${t("sẽ liên hệ xác nhận tiệm phù hợp và giờ hẹn tại")} ${booking.area}.`}
        </p>
      )}
      <p className="muted">
        {catalog.brand} {t("lưu thông tin để điều phối. Đơn chờ duyệt được hủy miễn phí. Chỉ trả tiền dịch vụ và tip cho chủ nền tảng sau buổi.")}
      </p>
      <p className="notice">
        <Clock3 />
        {cancellationTerms(catalog)}
      </p>
      {error && (
        <p role="alert" className="warning">
          {t(error)}
        </p>
      )}
      <Policies />
      <label className="consent">
        <input name="terms" type="checkbox" value="2026-12-v2" required /> {t("Tôi đồng ý điều khoản, chính sách hủy và việc xử lý thông tin đặt lịch.")}
      </label>
      <button className="primary full" disabled={busy || quoting || (catalog.bookingExtras && (!quote || quoteKey !== quote.promoCode + ':' + quote.pointsUsed))}>
        {busy ? t('Đang gửi…') : t('Gửi yêu cầu đặt lịch')}
      </button>
    </form>
  )
}
export function Receipt({
  booking,
  today,
  history,
  contact,
}: {
  contact?: (value: Booking) => void
  booking: Booking
  today: string
  history: () => void
}) {
  return (
    <>
      <div className="notice">
        <CheckCircle2 />
        {t("Đơn #")}{booking.id.slice(0, 8).toUpperCase()} {t("đang chờ duyệt. Vui lòng đợi")} {catalog.brand}{' '}
        {t("liên hệ trước giờ hẹn.")}
      </div>
      <p className="muted">{t("Trong giờ mở cửa (")}{catalog.open}–{catalog.close}{t("), spa đặt mục tiêu phản hồi trong 15 phút. Yêu cầu ngoài giờ được xử lý khi mở cửa lại.")}</p>
      <Summary booking={booking} today={today} />
      {contact && <button className="link" onClick={() => contact(booking)}>{t("Nhắn spa về lịch này")}</button>}
      <p className="muted">{t("Bạn có thể theo dõi trạng thái trong Lịch hẹn của tôi.")}</p>
      <button className="primary full" onClick={history}>
        {t("Xem lịch hẹn của tôi")}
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
          ? t('Phí hủy dự kiến ') +
            money(fee) +
            '. ' +
            catalog.brand +
            t(' sẽ liên hệ, hệ thống không tự trừ tiền.')
          : t('Bạn có thể hủy miễn phí.')}
      </p>
      {error && (
        <p role="alert" className="warning">
          {t(error)}
        </p>
      )}
      <button className="primary full danger" onClick={save} disabled={busy}>
        {t("Xác nhận hủy")}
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
  notifications,
  favorites,
  contact,
  session,
  refresh,
  bookings,
  now,
  today,
  cancel,
  rebook,
  search,
}: {
  session: Session
  refresh: () => void
  favorites: ReturnType<typeof useFavoriteTechs>
  bookings: Booking[]
  contact?: (value: Booking) => void
  now: number
  today: string
  cancel: (value: Booking) => void
  notifications: () => void
  rebook: (value: Search) => void
  search: () => void
}) {
  if (!bookings.length)
    return (
      <div className="empty">
        <CalendarDays />
        <h3>{t("Chưa có lịch hẹn")}</h3>
        <p>{t("Yêu cầu của bạn sẽ xuất hiện ở đây.")}</p>
        <button className="primary" onClick={search}>
          {t("Chọn giờ hẹn")}
        </button>
      </div>
    )
  return (
    <>
      {[...bookings].sort((a, b) => {
        const isUpcoming = (item: Booking) => ['pending', 'confirmed'].includes(item.status) && timestamp(item.day, item.hour) > now
        const aNext = isUpcoming(a), bNext = isUpcoming(b)
        if (aNext !== bNext) return aNext ? -1 : 1
        const delta = timestamp(a.day, a.hour) - timestamp(b.day, b.hour)
        return aNext ? delta : -delta
      }).map((b, index) => {
        const calendar=calendarEntry(b,now)
        const past = timestamp(b.day, b.hour) <= now
        const active = ['pending', 'confirmed'].includes(b.status)
        return (
          <article key={b.id} className="appointment">
            {b.startCodes?.filter(x=>x.expires>now).map(x=><p className="notice" key={x.techId}>
              {t('Mã bắt đầu')} · {x.name} <strong>{x.code}</strong><br/>
              {t('Chỉ đọc mã cho KTV khi bạn sẵn sàng bắt đầu.')}
            </p>)}
            {b.status==='confirmed' && !b.paidAt && !b.startCodes?.length && timestamp(b.day,b.hour)+b.duration*60000>now && b.progress!=='started' && <small>{t('Khi KTV đến, tải lại lịch để xem mã từ 15 phút trước giờ hẹn.')}</small>}
            {index === 0 && active && !past && <h3>{t("Lịch sắp tới")}</h3>}
            {b.status === 'confirmed' &&
              b.progress &&
              !['offered', 'finished'].includes(b.progress) && (
                <TripMap request={() => api('/trip/' + b.id, session)} />
              )}
            {calendar&&<a className="link" download="tn-spa.ics" href={'data:text/calendar;charset=utf-8,'+encodeURIComponent(calendar)}>{t('Thêm vào lịch điện thoại')}</a>}
            <div className="order-state">
              <b>
                {b.paidAt
                  ? t('Hoàn thành · Đã thanh toán')
                  : past && active
                    ? b.status === 'pending'
                      ? t('Hết hạn')
                      : t('Chờ xác nhận thanh toán')
                    : b.expiredAt ? t('Hết hạn') : t(states[b.status])}
              </b>{' '}
              · #{b.id.slice(0, 8).toUpperCase()}
            </div>
            <Summary booking={b} today={today} />
            {b.series&&<p>Lịch tuần · Buổi {b.week} · #{b.series.slice(0,8)}</p>}
            {b.redemption&&<p>{b.redemption.name} · Trả trước {money(b.redemption.amount)} · Còn {money(b.price-b.redemption.amount)}</p>}
            {catalog.bookingExtras&&active&&!b.paidAt&&(b.status==='confirmed'||(!past&&!b.series&&(b.groupSize??1)===1))&&<ManageVisit b={b} session={session} refresh={refresh}/>}
            {b.status==='confirmed' && !b.paidAt && b.price>(b.redemption?.amount??0) && <div className="notice" style={{overflowWrap:'anywhere'}}>
              <strong>{t('Chỉ trả cho chủ nền tảng sau buổi, kể cả tip.')}</strong>
              {b.payout ? <p>{b.payout.bank}<br/><b>{b.payout.account}</b><br/>{b.payout.recipient}<br/>
                {money(b.price-(b.redemption?.amount??0))} · {t('Nội dung chuyển khoản')} TN{b.id.slice(0,8).toUpperCase()}<br/>
                {t('Nếu đã chuyển, chờ xác nhận. Không chuyển lần hai.')}</p> :
                <p>{t('Liên hệ chủ nền tảng để nhận hướng dẫn thanh toán.')}</p>}
            </div>}
            {active && !b.paidAt && b.progress && !(b.groupAssignments && b.groupAssignments.length > 1) && (
              <p className="notice">
                {stageLabel(b.progress)}
              </p>
            )}
            {active && !past && b.moveNotice && (
              <p className="notice">
                {b.moveNotice}{' '}
                {b.change &&
                  b.change.hour +
                  ' · ' +
                  b.change.day.split('-').reverse().join('/') +
                  (b.change.expiresAt
                    ? t(' · Giữ đến ') +
                      new Date(b.change.expiresAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '')}
              </p>
            )}
            {session.email && !past && active && !b.change && !b.redemption && (
              <ChangeTime {...{ b, session, refresh }} />
            )}
            {b.paidAt && <ReturnVisit b={b} session={session} book={rebook} notifications={notifications} />}
            {b.paidAt && <Ratings favorites={favorites} book={rebook} b={b} session={session} refresh={refresh} />}

            <div className="footer-actions">
              {contact && <button className="link" onClick={() => contact(b)}>{t("Nhắn spa về lịch này")}</button>}
              {!past && active && (
                <button className="link" onClick={() => cancel(b)}>
                  {t("Hủy lịch")}
                </button>
              )}
              <button
                className="outline"
                disabled={!services[b.service]?.active}
                onClick={() =>
                  rebook(returnSearch(b, null) ?? {
                    mode: b.mode,
                    service: b.service,
                    area: b.area,
                    duration: b.primaryDuration??b.duration,
                    day: '',
                    hour: '',
                  })
                }
              >
                {returnSearch(b) ? t("Chọn giờ tại tiệm này") : t("Đặt lại dịch vụ")}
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
      <h3>{t("Chọn dịch vụ và giờ mong muốn")}</h3>
      <p>
        {t("So sánh giá dự kiến tại nhà và tại spa. Chọn khu vực và giờ trong")} {catalog.days} {t("ngày tới theo giờ Việt Nam.")}
      </p>
      <h3>{t("Đăng nhập để đặt lịch")}</h3>
      {catalog.firebase ? (
        <p>
          {t("Tạo tài khoản bằng email và mật khẩu. Mở liên kết xác nhận trong thư, rồi quay lại để tiếp tục.")}
        </p>
      ) : (
        <p>
          {t("Lần đầu, tạo tài khoản và quét mã QR bằng ứng dụng Authenticator. Lần sau, nhập mã tài khoản trên ứng dụng cùng OTP 6 số.")}
        </p>
      )}
      <h3>{t("Gửi yêu cầu và chờ duyệt")}</h3>
      <p>
        {t("Nhập số điện thoại để được liên hệ. Nếu đặt tại nhà, nhập địa chỉ và ghim vị trí nếu cần.")}
      </p>
      <div className="notice">
        <CircleHelp />
        {t("Mở “Lịch hẹn của tôi” để xem, hủy hoặc đặt lại. Chỉ đến spa sau khi lịch đã được xác nhận và có địa chỉ.")}
      </div>
    </>
  )
}

function stageLabel(stage:string) {
  return ({
                      offered: t('Chờ kỹ thuật viên nhận ca'),
                      accepted: t('Kỹ thuật viên đã nhận lịch'),
                      travel: t('Kỹ thuật viên đang di chuyển'),
                      arrived: t('Kỹ thuật viên đã đến'),
                      started: t('Đang thực hiện dịch vụ'),
                      finished: t('Đã thực hiện dịch vụ'),
                      refused: t('Spa đang phân công lại'),
                    } as Record<string,string>)[stage]
}
