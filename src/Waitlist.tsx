import { t } from './i18n'
import { useEffect, useState } from 'react'
import { CalendarDays, Clock3, X } from 'lucide-react'
import { api, type Session } from './api'
import { modes, services, type Search, primaryAvailable } from './booking'

type Row = {
  partySize?: number
  spaId?: number | null
  techId?: number | null
  id: string
  mode: 'home' | 'spa'
  area: string
  service: number
  duration: number
  day: string
  hour: string
}

export function Waitlist({ session, check }: { session: Session; check: (s: Search) => void }) {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const load = () =>
    api<Row[]>('/waitlist', session)
      .then(setRows)
      .catch((e) => setError(e.message))
  useEffect(() => {
    void load()
  }, [session])
  async function remove(id: string) {
    setBusy(id)
    setError('')
    try {
      await api('/waitlist/' + id + '/cancel', session, {})
      setRows((old) => old.filter((row) => row.id !== id))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  return (
    <section className="waitlist-list" aria-label={t('Theo dõi giờ trống')}>
      <h3>{t('Đang theo dõi giờ trống')}</h3>
      {error && (
        <p className="warning" role="alert">
          {t(error)}
        </p>
      )}
      {!rows.length ? (
        <p className="muted">{t('Bạn chưa theo dõi khung giờ nào.')}</p>
      ) : (
        rows.map((row) => (
          <div className="waitlist-row" key={row.id}>
            <div>
              <b>
                {t(services[row.service]?.name)} · {row.duration} {t('phút')}
              </b>
              <small>
                <CalendarDays size={15} /> {row.day.split('-').reverse().join('/')} ·{' '}
                {t(modes[row.mode])} · {row.area}
              </small>
              {row.hour && (
                <small>
                  <Clock3 size={15} /> {t('Chờ giờ')} {row.hour}
                </small>
              )}
            </div>
            {primaryAvailable(services[row.service], row.mode) && (
              <button
                className="link"
                onClick={() =>
                  check({
                    mode: row.mode,
                    area: row.area,
                    service: row.service,
                    day: row.day,
                    hour: row.hour,
                    duration: row.duration,
                    spaId: row.spaId ?? undefined,
                    partySize: row.partySize,
                    preferredId: row.techId ?? undefined,
                  })
                }
              >
                {t('Kiểm tra lại giờ trống')} · {row.partySize || 1}
              </button>
            )}
            <button
              className="icon"
              aria-label={t('Ngừng theo dõi')}
              disabled={busy === row.id}
              onClick={() => void remove(row.id)}
            >
              <X size={18} />
            </button>
          </div>
        ))
      )}
    </section>
  )
}
