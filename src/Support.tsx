import { useEffect, useState, useRef } from 'react'
type Message = { id: string; message: string; owner: boolean; at: number }
export function Support({
  owner = false,
  embedded = false,
  request,
}: {
  embedded?: boolean
  owner?: boolean
  request: (path: string, body?: object) => Promise<any>
}) {
  const [open, show] = useState(embedded),
    [recipient, select] = useState(''),
    [threads, list] = useState<{ id: string; email: string }[]>([]),
    [messages, set] = useState<Message[]>([]),
    [draft, edit] = useState(''),
    [error, notice] = useState(''),
    [sending, busy] = useState(false)
  const call = useRef(request)
  call.current = request
  const path = owner ? 'chat/' + recipient : '/chat'
  useEffect(() => {
    if (!open) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        if (owner) {
          const contacts = await call.current('chat')
          if (active) list(contacts)
        }
        if (!owner || recipient) {
          const result = await call.current(path)
          if (active) set(result)
        }
      } catch (e) {
        if (active) notice((e as Error).message)
      } finally {
        if (active) timer = setTimeout(refresh, 4000)
      }
    }
    void refresh()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [open, owner, path, recipient])
  return (
    <section aria-label="Tin nhắn hỗ trợ">
      {!embedded && (
        <button type="button" onClick={() => show(!open)}>
          {open ? 'Đóng trò chuyện' : 'Nhắn tin với ' + (owner ? 'khách hàng' : 'spa')}
        </button>
      )}
      {open && (
        <div>
          {owner && (
            <label>
              Khách hàng
              <select
                disabled={sending}
                value={recipient}
                onChange={(e) => {
                  select(e.target.value)
                  set([])
                  edit('')
                }}
              >
                <option value="">Chọn hội thoại</option>
                {threads.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.email}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(!owner || recipient) && (
            <>
              <div role="log">
                {messages.map((m) => (
                  <p key={m.id}>
                    <strong>{m.owner ? 'Spa' : 'Khách'}</strong> · {m.message}
                  </p>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (sending || !draft.trim()) return
                  busy(true)
                  try {
                    set(await call.current(path, { message: draft }))
                    edit('')
                    notice('')
                  } catch (e) {
                    notice((e as Error).message)
                  } finally {
                    busy(false)
                  }
                }}
              >
                <label>
                  Tin nhắn
                  <textarea
                    maxLength={1000}
                    required
                    value={draft}
                    disabled={sending}
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                <button disabled={sending}>Gửi</button>
              </form>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  )
}
