import { useEffect, useState } from 'react'
import { CalendarDays, Clock3, X } from 'lucide-react'
import { api, type Session } from './api'
import { modes, services } from './booking'

type Row = {
  id: string
  mode: 'home' | 'spa'
  area: string
  service: number
  duration: number
  day: string
  hour: string
}

export function Waitlist({ session }: { session: Session }) {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const load = () => api<Row[]>('/waitlist', session).then(setRows).catch((e) => setError(e.message))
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
    <section className="waitlist-list" aria-label="Theo dõi giờ trống">
      <h3>Đang theo dõi giờ trống</h3>
      {error && <p className="warning" role="alert">{error}</p>}
      {!rows.length ? (
        <p className="muted">Bạn chưa theo dõi khung giờ nào.</p>
      ) : (
        rows.map((row) => (
          <div className="waitlist-row" key={row.id}>
            <div>
              <b>{services[row.service]?.name} · {row.duration} phút</b>
              <small><CalendarDays size={15} /> {row.day.split('-').reverse().join('/')} · {modes[row.mode]} · {row.area}</small>
              {row.hour && <small><Clock3 size={15} /> Chờ giờ {row.hour}</small>}
            </div>
            <button className="icon" aria-label="Ngừng theo dõi" disabled={busy === row.id} onClick={() => void remove(row.id)}>
              <X size={18} />
            </button>
          </div>
        ))
      )}
    </section>
  )
}
