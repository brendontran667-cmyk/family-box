import { useEffect, useState, useRef } from 'react'
import { Flower2, Send } from 'lucide-react'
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
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const latest = messages.at(-1)?.id
  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [latest, open])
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
    <section className={embedded ? 'guest-chat' : undefined} aria-label="Tin nhắn hỗ trợ">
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
              <div
                role="log"
                ref={log}
                aria-label="Nội dung hội thoại"
                onScroll={(e) => {
                  const box = e.currentTarget
                  follow.current = box.scrollHeight - box.clientHeight - box.scrollTop < 64
                }}
              >
                {embedded && !messages.length && (
                  <div className="chat-welcome">
                    <span aria-hidden="true">
                      <Flower2 size={30} />
                    </span>
                    <h3>Spa có thể giúp gì cho bạn?</h3>
                    <p>Hỏi về dịch vụ, giờ trống hoặc lịch hẹn của bạn.</p>
                  </div>
                )}
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={'chat-message ' + (m.owner === owner ? 'outgoing' : 'incoming')}
                  >
                    <small>
                      {m.owner === owner ? 'Bạn' : m.owner ? 'Spa' : 'Khách'} ·{' '}
                      <time dateTime={new Date(m.at).toISOString()}>
                        {new Date(m.at).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </small>
                    <p>{m.message}</p>
                  </div>
                ))}
              </div>
              <form
                className="chat-compose"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (sending || !draft.trim()) return
                  busy(true)
                  try {
                    follow.current = true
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
                  <span>Tin nhắn</span>
                  <textarea
                    placeholder="Nhập tin nhắn…"
                    rows={2}
                    maxLength={1000}
                    required
                    value={draft}
                    disabled={sending}
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                <button disabled={sending || !draft.trim()}>
                  <Send size={16} aria-hidden="true" />
                  {sending ? 'Đang gửi' : 'Gửi'}
                </button>
              </form>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  )
}
