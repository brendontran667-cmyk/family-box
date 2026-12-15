import { useState } from 'react'
import { api, type Session } from './api'

export function LinkHistory({ session, refresh }: { session: Session; refresh: () => void }) {
  const [busy, lock] = useState(false)
  const [error, fail] = useState('')
  const [count, done] = useState<number | null>(null)
  return count !== null ? (
    <p role="status" className="notice">
      Đã liên kết tài khoản cũ với {count} lịch hẹn.
    </p>
  ) : (
    <details className="link-history">
      <summary>Liên kết lịch cũ từ Authenticator</summary>
      <form
        className="entry"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const form = new FormData(event.currentTarget)
          lock(true)
          fail('')
          try {
            const result = await api<{ count: number }>('/link-legacy', session, {
              id: String(form.get('id')).trim().toUpperCase(),
              code: form.get('code'),
            })
            done(result.count)
            refresh()
          } catch (e) {
            fail((e as Error).message)
          } finally {
            lock(false)
          }
        }}
      >
        <p>
          Chỉ thực hiện một lần. Lịch cũ sẽ thuộc tài khoản <b>{session.email}</b>.
        </p>
        <label>
          Mã tài khoản cũ
          <input
            name="id"
            required
            pattern="[a-fA-F0-9]{16}"
            maxLength={16}
            placeholder="16 ký tự trong Authenticator"
          />
        </label>
        <label>
          Mã OTP
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
          />
        </label>
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
        <button className="outline" disabled={busy}>
          {busy ? 'Đang kiểm tra…' : 'Liên kết lịch hẹn'}
        </button>
      </form>
    </details>
  )
}
