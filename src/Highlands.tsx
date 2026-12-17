import { useEffect, useState } from 'react'
import { ChevronRight, Copy, Star, Ticket, Clock3 } from 'lucide-react'
import { api, type Session } from './api'
import {
  catalog,
  services,
  money,
  firstDay,
  serviceAvailable,
  type Booking,
  type Search,
} from './booking'
import { dayLabel, t } from './i18n'
import { TechnicianPhoto } from './TechnicianPhoto'
import { groupSlotFits, type Slot } from './Schedule'
import { favoritesFromVisits } from './personal'
import { PartnerSpas } from './PartnerSpas'
import { returnSearch } from './ReturnVisit'
import type { ComponentProps } from 'react'

export type Feed = {
  offers: { code: string; type: string; value: number; expiresAt?: number }[]
  ratings: Record<number, { count: number; total: number }>
  reviews: { stars: number; text: string }[]
}
type Member = {
  tier: string
  points: number
  passes: { name: string; balance: number; until?: number; kind: string }[]
  plans: { name: string; price: number; days: number }[]
}
type Book = (s: Search) => void

function Team({ query, book, today }: { query: Search; book: Book; today: string }) {
  const [slots, set] = useState<Slot[]>()
  const [error, fail] = useState(false)
  const key = JSON.stringify({ ...query, day: query.day || firstDay(query, Date.now()), hour: '' })
  useEffect(() => {
    let live = true
    const timer = setTimeout(
      () =>
        api<{ slots: Slot[] }>('/availability', null, JSON.parse(key))
          .then((r) => {
            if (live) set(r.slots)
          })
          .catch(() => {
            if (live) fail(true)
          }),
      250,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [key])
  const search: Search = JSON.parse(key)
  const people = new Map<number, Slot['options'][number] & { hour: string }>()
  for (const slot of slots ?? [])
    for (const o of slot.options) {
      if (
        o.techId == null ||
        people.has(o.techId) ||
        !groupSlotFits(
          { ...slot, options: slot.options.filter((x) => x.spaId === o.spaId) },
          query.partySize ?? 1,
          query.mode,
        )
      )
        continue
      people.set(o.techId, { ...o, hour: slot.hour })
    }
  return (
    <section className="wrap discovery">
      <h2>{t(catalog.theme.teamTitle)}</h2>
      <p>
        {t(services[query.service].name)} · {query.duration} {t('phút')} ·{' '}
        {dayLabel(search.day, today)}
      </p>
      <div className="lineup">
        {[...people.values()]
          .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
          .map((p) => (
            <button
              className="expert"
              key={p.techId}
              onClick={() =>
                book({
                  ...search,
                  preferredId: p.techId!,
                  preferredName: p.name,
                  spaId: p.spaId ?? undefined,
                })
              }
            >
              <TechnicianPhoto name={p.name || t('Kỹ thuật viên')} image={p.image} />
              <span>
                <b>{p.name}</b>
                {p.count ? (
                  <small>
                    ★ {p.rating}/5 ({p.count})
                  </small>
                ) : null}
                <small>
                  {p.bio && !p.bio.startsWith('Dịch vụ phụ trách')
                    ? p.bio
                    : t(services[query.service].name)}
                </small>
                <strong>
                  <Clock3 size={15} />
                  {t('Giờ còn trống')} · {p.hour}
                </strong>
              </span>
            </button>
          ))}
      </div>
      {!people.size && (
        <p role="status">
          {t(
            error
              ? 'Chưa tải được lịch trống.'
              : slots
                ? 'Chưa có KTV trống cho lựa chọn này.'
                : 'Đang tải lịch…',
          )}
        </p>
      )}
      {!people.size && (slots || error) && (
        <button className="outline" onClick={() => book(search)}>
          {t('Xem lịch khác')} <ChevronRight size={17} />
        </button>
      )}
    </section>
  )
}
function Wallet({ session, open }: { session: Session | null; open: () => void }) {
  const [member, set] = useState<Member>()
  useEffect(() => {
    let live = true
    if (session?.email)
      api<Member>('/membership', session)
        .then((m) => {
          if (live) set(m)
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [session])
  return (
    <div className="wallet">
      <small>{catalog.brand}</small>
      <h2>{t(catalog.theme.walletTitle)}</h2>
      {member ? (
        <>
          <b>
            {t(member.tier)} · {member.points ?? 0} {t('điểm')}
          </b>
          {member.passes
            .filter((p) => p.balance && (!p.until || p.until > Date.now()))
            .map((p, i) => (
              <p key={i}>
                {p.name} · {p.kind === 'gift' ? money(p.balance) : p.balance + ' ' + t('lượt')}
              </p>
            ))}
          {member.plans.map((p, i) => (
            <p key={i}>
              {p.name} · {money(p.price)} {p.days > 0 && ' · ' + p.days + ' ' + t('ngày')}
            </p>
          ))}
        </>
      ) : (
        <p>{t('Điểm thưởng và gói tháng')}</p>
      )}
      <button className="outline" onClick={open}>
        {t('Xem thẻ')} <ChevronRight size={16} />
      </button>
    </div>
  )
}

export function Highlands({
  query,
  book,
  venue,
  session,
  open,
  saved,
  rows,
  today,
  ready,
}: {
  query: Search
  book: Book
  venue: ComponentProps<typeof PartnerSpas>['book']
  session: Session | null
  open: () => void
  saved: () => void
  rows: Booking[]
  today: string
  ready: boolean
}) {
  const [feed, set] = useState<Feed>()
  const [copied, copy] = useState('')
  useEffect(() => {
    if (!catalog.firebase) return
    let live = true
    const timer = setTimeout(
      () =>
        api<Feed>('/catalog?showcase=1', null)
          .then((x) => {
            if (live && x.offers) set(x)
          })
          .catch(() => {}),
      150,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [])
  const picks = favoritesFromVisits(rows, services)
    .filter((i) => serviceAvailable(services[i], query.mode))
    .slice(0, 3)
  const last = rows
    .filter((b) => b.paidAt && serviceAvailable(services[b.service], b.mode))
    .sort((a, b) => b.paidAt! - a.paidAt!)[0]
  const repeat =
    last &&
    (returnSearch(last) ??
      (last.mode === 'home'
        ? {
            mode: last.mode,
            area: last.area,
            service: last.service,
            duration: last.primaryDuration ?? last.duration,
            partySize: last.groupSize ?? 1,
            preferredId: last.techId ?? undefined,
            preferredName: last.technician ?? undefined,
            day: '',
            hour: '',
          }
        : undefined))
  return (
    <>
      {catalog.theme.teamVisible && ready && catalog.managedStaff && catalog.accepting && (
        <Team key={JSON.stringify(query) + today} query={query} book={book} today={today} />
      )}
      {catalog.theme.spaVisible && <PartnerSpas book={venue} ratings={feed?.ratings} />}
      {catalog.firebase && (
        <>
          {(catalog.theme.offersVisible ||
            catalog.theme.repeatVisible ||
            catalog.theme.walletVisible) && (
            <section
              className="wrap perks"
              style={
                !catalog.theme.walletVisible ||
                (!catalog.theme.offersVisible && !catalog.theme.repeatVisible)
                  ? { gridTemplateColumns: '1fr' }
                  : undefined
              }
            >
              {(catalog.theme.offersVisible || catalog.theme.repeatVisible) && (
                <div>
                  {catalog.theme.offersVisible && (
                    <>
                      <h2>{t(catalog.theme.offersTitle)}</h2>
                      {feed?.offers.length ? (
                        feed.offers.map((o) => (
                          <article key={o.code} className="ticket">
                            <Ticket />
                            <div>
                              <b>
                                {o.code} · {o.type === 'percent' ? o.value + '%' : money(o.value)}
                              </b>
                              {o.expiresAt && (
                                <small>
                                  {t('Hạn dùng')}{' '}
                                  {new Date(o.expiresAt).toLocaleDateString('vi-VN', {
                                    timeZone: 'Asia/Ho_Chi_Minh',
                                  })}
                                </small>
                              )}
                            </div>
                            <button
                              className="link"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(o.code)
                                  copy(o.code)
                                } catch {
                                  copy('!')
                                }
                              }}
                            >
                              <Copy size={16} />
                              {t(copied === o.code ? 'Đã sao chép' : 'Sao chép')}
                            </button>
                          </article>
                        ))
                      ) : (
                        <p>{t('100 điểm đổi 10.000đ')}</p>
                      )}
                      {copied === '!' && <p role="status">{t('Chọn mã để sao chép thủ công')}</p>}
                    </>
                  )}
                  {catalog.theme.repeatVisible && (
                    <>
                      <h2>{t(catalog.theme.repeatTitle)}</h2>
                      {repeat && (
                        <button className="outline" onClick={() => book(repeat)}>
                          {t(services[repeat.service].name)} <ChevronRight size={16} />
                        </button>
                      )}
                      {session && ready && picks.length > 0 && (
                        <>
                          <h3>{t('Gợi ý từ các buổi đã dùng')}</h3>
                          {picks.map((i) => (
                            <button
                              key={i}
                              className="link"
                              onClick={() =>
                                book({
                                  area: query.area,
                                  mode: query.mode,
                                  service: i,
                                  duration: services[i].minutes[0],
                                  day: '',
                                  hour: '',
                                })
                              }
                            >
                              {t(services[i].name)} <ChevronRight size={16} />
                            </button>
                          ))}
                        </>
                      )}
                      <button className="link" onClick={saved}>
                        {t('Dịch vụ yêu thích')} · {t('KTV yêu thích')} <ChevronRight size={16} />
                      </button>
                    </>
                  )}
                </div>
              )}
              {catalog.theme.walletVisible && (
                <Wallet key={session?.id} session={session} open={open} />
              )}
            </section>
          )}
          {catalog.theme.reviewsVisible && (
            <section className="wrap discovery">
              <h2>{t(catalog.theme.reviewsTitle)}</h2>
              {feed?.reviews.length ? (
                <div className="lineup">
                  {feed.reviews.map((r, i) => (
                    <blockquote key={i}>
                      <b aria-label={r.stars + '/5'}>
                        {Array.from({ length: r.stars }, (_, k) => (
                          <Star key={k} size={16} fill="currentColor" />
                        ))}
                      </b>
                      <p>{r.text}</p>
                    </blockquote>
                  ))}
                </div>
              ) : (
                <p>{t('Bạn có thể chia sẻ nhận xét sau khi hoàn thành dịch vụ.')}</p>
              )}
            </section>
          )}
        </>
      )}
    </>
  )
}
