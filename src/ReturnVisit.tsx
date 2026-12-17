import { useState } from 'react'
import { api, type Session } from './api'
import { catalog, dateOptions, serviceAvailable, services, type Booking, type Search } from './booking'
import { t } from './i18n'

export function returnSearch(b: Booking, techId: number | null | undefined = b.techId): Search | undefined {
  if (!b.paidAt || b.mode !== 'spa' || b.spaId == null || !serviceAvailable(services[b.service], 'spa')) return
  const spa = catalog.spas.find(s => s.id === b.spaId && s.services.includes(b.service))
  const area = catalog.areas.find(a => a.id === spa?.area)
  if (!spa || !area) return
  const member = b.groupAssignments?.find(m => m.techId === techId)
  return {
    mode: 'spa', spaId: spa.id, area: area.name, service: b.service,
    duration: b.primaryDuration??b.duration, partySize: b.groupSize ?? 1, day: '', hour: '',
    preferredId: catalog.managedStaff && techId != null ? techId : undefined,
    preferredName: techId == null ? undefined : member?.name ?? b.technician ?? undefined,
  }
}

export function ReturnVisit({ b, session, book, notifications }: {
  b: Booking
  session: Session
  book: (search: Search) => void
  notifications: () => void
}) {
  const [saved, setSaved] = useState(b.remindDay)
  const [editing, setEditing] = useState(false)
  const [day, setDay] = useState(saved ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const search = returnSearch(b)
  if (!session.email || !search) return null
  const dates = dateOptions(Date.now(), 31)
  async function save(value: string | null) {
    setBusy(true)
    setError('')
    try {
      await api('/bookings/' + b.id + '/reminder', session, { day: value })
      setSaved(value ?? undefined)
      setDay(value ?? '')
      setEditing(false)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="return-visit">
      <button className="primary" type="button" onClick={() => book(search)}>
        {t('Đặt lại cùng tiệm')}{search.preferredId != null && search.preferredName ? ' · ' + search.preferredName : ''}
      </button>
      {saved && <span role="status">{t('Nhắc đặt lại lúc 9 giờ ngày')} {saved.split('-').reverse().join('/')}</span>}
      <div className="footer-actions">
        <button type="button" className="link" disabled={busy} onClick={() => {
          setEditing(!editing)
          setError('')
          setDay(saved ?? '')
        }}>{editing ? t('Đóng') : saved ? t('Đổi ngày nhắc') : t('Nhắc tôi sau')}</button>
        {saved && <button type="button" className="link" disabled={busy} onClick={() => save(null)}>{t('Hủy nhắc')}</button>}
      </div>
      {editing && <>
        <label>{t('Nhắc đặt lại lúc 9 giờ sáng (giờ Việt Nam)')}
          <input type="date" min={dates[1]} max={dates[30]} value={day} disabled={busy}
            onChange={e => setDay(e.target.value)} />
        </label>
        <button type="button" className="outline" disabled={busy || !dates.slice(1).includes(day)}
          onClick={() => save(day)}>{t('Lưu lời nhắc')}</button>
      </>}
      {error && <div role="alert">{t(error)} {error === 'Hãy bật thông báo trước.' &&
        <button type="button" className="link" onClick={notifications}>{t('Bật thông báo')}</button>}</div>}
    </section>
  )
}
