import { useEffect, useState } from 'react'
import { returnSearch } from './ReturnVisit'
import { Heart, Star } from 'lucide-react'
import { api, type Session } from './api'
import { services, catalog, type Booking, type Search } from './booking'
import { t } from './i18n'
import { TechnicianPhoto } from './TechnicianPhoto'
import './reviews.css'

type Member = NonNullable<Booking['groupAssignments']>[number]
type Favorite = Member & Pick<Search, 'area' | 'duration' | 'service' | 'mode'>
type Book = (search: Search) => void
const criteria = {
  skill: 'Tay nghề',
  attitude: 'Thái độ phục vụ',
  punctuality: 'Đúng giờ',
  hygiene: 'Vệ sinh và tác phong',
}
const levels = ['Rất không hài lòng', 'Không hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng']
function members(b: Booking): Member[] {
  return b.groupAssignments?.length
    ? b.groupAssignments
    : [{ techId: b.techId ?? null, name: b.technician, image: null, spaId: b.spaId ?? null }]
}
function score(b: Booking, m: Member) {
  return b.reviewedTechs?.length
    ? b.reviewedTechs.find((x) => x.techId === m.techId)?.stars
    : m.techId === (b.techId ?? null)
      ? b.stars
      : undefined
}
export function needsRating(b: Booking) {
  return b.status === 'confirmed' && !!b.paidAt && members(b).some((m) => !score(b, m))
}

function Rebook({ item, book }: { item: Favorite; book: Book }) {
  if (item.techId == null || !services[item.service]?.active || !catalog.managedStaff) return null
  return (
    <button
      type="button"
      className="link"
      onClick={() =>
        book({
          mode: item.mode,
          service: item.service,
          area: item.area,
          day: '',
          hour: '',
          duration: item.duration,
          spaId: catalog.spas.some(s=>s.id===item.spaId && s.services.includes(item.service)) ? item.spaId ?? undefined : undefined,
          preferredId: item.techId!,
          preferredName: item.name ?? undefined,
        })
      }
    >
      {t('Đặt lại với KTV này')}
    </button>
  )
}

export function useFavoriteTechs(session: Session | null,sync=0) {
  const [items, setItems] = useState<Favorite[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setItems([])
    setError('')
    if (session?.email)
      api<Favorite[]>('/favorite-techs', session)
        .then((rows) => {
          if (active) setItems(rows)
        })
        .catch((e) => {
          if (active) setError(e.message)
        })
    return () => {
      active = false
    }
  }, [session,sync])
  async function toggle(techId: number, booking?: string) {
    if (!session || busy) return
    setBusy(true)
    setError('')
    try {
      setItems(
        await api<Favorite[]>('/favorite-techs', session, { techId, booking, enabled: !!booking }),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { items, busy, error, toggle }
}
type Favorites = ReturnType<typeof useFavoriteTechs>
export function SavedTechs({ favorites, book }: { favorites: Favorites; book: Book }) {
  return (
    <>
      {favorites.error && <p role="alert">{t(favorites.error)}</p>}
      {!!favorites.items.length && (
        <section>
          <h3>{t('KTV yêu thích')}</h3>
          {favorites.items.map((item) => (
            <div className="review-person" key={item.techId}>
              <TechnicianPhoto
                name={item.name || t('Kỹ thuật viên')}
                image={item.image ?? undefined}
              />
              <div>
                <b>{item.name}</b>
                <small>{t(services[item.service]?.name)}</small>
                <Rebook item={item} book={book} />
              </div>
              <button
                className="icon"
                disabled={favorites.busy}
                aria-label={t('Bỏ yêu thích')}
                onClick={() => favorites.toggle(item.techId!)}
              >
                <Heart fill="currentColor" />
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  )
}

function Stars({
  label,
  value,
  change,
}: {
  label: string
  value: number
  change: (n: number) => void
}) {
  return (
    <div role="group" className="review-stars" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          aria-label={n + ' ' + t('sao')}
          aria-pressed={value === n}
          className={n <= value ? 'lit' : ''}
          onClick={() => change(n)}
        >
          <Star fill={n <= value ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
type Props = {
  b: Booking
  session: Session
  refresh?: () => void
  favorites: Favorites
  book: Book
}
export function Ratings(props: Props) {
  const { b } = props
  return (
    <section className="reviews">
      {props.refresh && <h3>{t('Đánh giá buổi massage')}</h3>}
      {members(b).map((m) => (
        <MemberRating key={b.id + ':' + m.techId} {...props} member={m} />
      ))}
    </section>
  )
}
function MemberRating({
  b,
  session,
  member: m,
  refresh,
  favorites,
  book,
}: Props & { member: Member }) {
  const [stars, rate] = useState(0)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [again, choose] = useState<boolean | null>(null)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(0)
  const done = score(b, m) || sent
  const name = m.name || b.technician || t('Kỹ thuật viên')
  const saved = favorites.items.some((f) => f.techId === m.techId)
  return (
    <div className="review-card">
      <div className="review-person">
        <TechnicianPhoto name={name} image={m.image ?? undefined} />
        <div>
          <b>{name}</b>
          <small>
            {t(b.label || services[b.service]?.name)} · {b.duration} {t('phút')}
          </small>
        </div>
        {session.email && m.techId != null && (
          <button
            type="button"
            className="icon"
            aria-label={t('KTV yêu thích') + ' ' + name}
            disabled={favorites.busy}
            aria-pressed={saved}
            onClick={() => favorites.toggle(m.techId!, saved ? undefined : b.id)}
          >
            <Heart fill={saved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      {favorites.error && <p role="alert">{t(favorites.error)}</p>}
      {b.partnerReplies?.filter(r=>r.techId===m.techId).map(r=><p key={r.techId}><b>{t('Phản hồi của tiệm')}</b> · {r.text}</p>)}
      {done ? (
        <p>
          {t('Đánh giá của bạn ·')} {done}/5 ★
        </p>
      ) : (
        <form
          className="review-form"
          onSubmit={async (event) => {
            event.preventDefault()
            if (!stars || busy) return
            setBusy(true)
            fail('')
            const form = new FormData(event.currentTarget)
            const comment = form.get('comment')
            const spaComment = form.get('spaComment')
            try {
              await api('/bookings/' + b.id + '/review', session, {
                techId: m.techId,
                stars,
                ...(String(form.get('publicNote')??'').trim()?{publicNote:String(form.get('publicNote')).trim()}:{}),
                comment,
                ...(spaComment ? { spaComment } : {}),
                scores,
                again,
              })
              setSent(stars)
              if (members(b).length === 1) refresh?.()
            } catch (e) {
              fail(t((e as Error).message))
              setBusy(false)
            }
          }}
        >
          <strong>{t('Bạn hài lòng với trải nghiệm này chứ?')}</strong>
          <Stars label={t('Đánh giá chung')} value={stars} change={rate} />
          {stars > 0 && <b role="status">{t(levels[stars - 1])}</b>}
          {catalog.firebase && (
            <>
              <div className="review-criteria">
                <small>{t('Đánh giá chi tiết (không bắt buộc)')}</small>
                {Object.entries(criteria).map(([key, label]) => (
                  <div key={key}>
                    <span>{t(label)}</span>
                    <Stars
                      label={t(label)}
                      value={scores[key]}
                      change={(n) => setScores({ ...scores, [key]: n })}
                    />
                  </div>
                ))}
              </div>
              <div role="group" aria-label={t('Bạn muốn đặt lại KTV này không?')}>
                <span>{t('Bạn muốn đặt lại KTV này không?')}</span>
                <div className="review-again">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={again === v}
                      onClick={() => choose(again === v ? null : v)}
                    >
                      {t(v ? 'Có' : 'Không')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {b.mode==='spa' && <label>{t('Nhận xét gửi cho tiệm (tùy chọn)')}<textarea name="spaComment" rows={2} maxLength={500}/></label>}
          <label>
            {t('Nhận xét riêng cho điều phối')}
            <textarea name="comment" rows={2} maxLength={500} />
          </label>
          <details><summary>{t('Chia sẻ công khai (tùy chọn)')}</summary>
            <label>{t('Nội dung này và số sao sẽ hiện trên trang chủ. Không ghi thông tin cá nhân.')}<textarea name="publicNote" maxLength={240} rows={2}/></label>
          </details>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={!stars || busy}>
            {t(busy ? 'Đang gửi…' : 'Gửi đánh giá')}
          </button>
        </form>
      )}
      {(!session.email || !returnSearch(b) || m.techId !== b.techId) &&
        <Rebook item={{ ...b, ...m }} book={book} />}
    </div>
  )
}
