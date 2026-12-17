import { useEffect, useState } from 'react'
import { api, type Session } from './api'
import { t } from './i18n'

export function Legacy({ session, done }: { session: Session; done: () => void }) {
  const [show, setShow] = useState(false)
  const [busy, lock] = useState(false)
  const [error, fail] = useState('')
  const [count, result] = useState<number>()
  useEffect(() => {
    let active = true
    api<{ available: boolean }>('/link-legacy', session)
      .then((x) => {
        if (active) setShow(x.available)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [session])
  if (count != null)
    return (
      <p role="status">
        {t('Số lịch đã liên kết')} · {count}
      </p>
    )
  if (!show) return null
  return (
    <details>
      <summary>{t('Liên kết lịch cũ bằng OTP')}</summary>
      <form
        className="entry"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          const data = new FormData(e.currentTarget)
          lock(true)
          fail('')
          try {
            const res = await api<{ count: number }>('/link-legacy', session, {
              id: String(data.get('id')).trim().toUpperCase(),
              code: data.get('code'),
            })
            result(res.count)
            done()
          } catch (err) {
            fail((err as Error).message)
          } finally {
            lock(false)
          }
        }}
      >
        <label>
          {t('Mã tài khoản cũ')}
          <input name="id" pattern="[a-fA-F0-9]{16}" required maxLength={16} />
        </label>
        <label>
          Authenticator OTP
          <input
            name="code"
            autoComplete="one-time-code"
            inputMode="numeric"
            required
            pattern="[0-9]{6}"
            maxLength={6}
          />
        </label>
        <label>
          <input type="checkbox" required /> {t('Chuyển lịch một lần sang')} {session.email}
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {t('Liên kết lịch cũ bằng OTP')}
        </button>
      </form>
    </details>
  )
}
