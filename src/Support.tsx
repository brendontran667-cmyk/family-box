import { t } from './i18n'
import { useEffect, useState, useRef } from 'react'
import { ArrowLeft, Flower2, MessageCircle, Search, Send } from 'lucide-react'

type Message = { id: string; message: string; owner: boolean; at: number }
type Thread = { id: string; email: string; preview?: string; lastAt?: number; lastOwner?: boolean }

function initials(value: string) {
  return value.split('@')[0].slice(0, 1).toUpperCase() || 'K'
}

function timeLabel(value?: number) {
  if (!value) return ''
  const date = new Date(value)
  const today = new Date()
  if (date.toDateString() === today.toDateString())
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

export function Support({
  owner = false,
  embedded = false,
  request,
  initialDraft = '',
}: {
  initialDraft?: string
  embedded?: boolean
  owner?: boolean
  request: (path: string, body?: object) => Promise<any>
}) {
  const [open, show] = useState(embedded),
    [recipient, select] = useState(''),
    [threads, list] = useState<Thread[]>([]),
    [messages, set] = useState<Message[]>([]),
    [draft, edit] = useState(initialDraft),
    [query, search] = useState(''),
    [error, notice] = useState(''),
    [sending, busy] = useState(false)
  const call = useRef(request)
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const latest = messages.at(-1)?.id
  const selected = threads.find((thread) => thread.id === recipient)
  const visibleThreads = threads.filter((thread) => thread.email.toLowerCase().includes(query.trim().toLowerCase()))
  const path = owner ? 'chat/' + recipient : '/chat'

  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [latest, open])

  call.current = request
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

  function choose(id: string) {
    select(id)
    set([])
    edit('')
    notice('')
    follow.current = true
  }

  return (
    <section
      className={`guest-chat${owner ? ' owner-chat' : ''}${owner && recipient ? ' has-selection' : ''}`}
      aria-label={t("Tin nhắn hỗ trợ")}
    >
      {!embedded && (
        <button type="button" className="support-toggle" onClick={() => show(!open)}>
          {open ? t('Đóng trò chuyện') : t('Nhắn tin với ') + (owner ? t('khách hàng') : 'spa')}
        </button>
      )}
      {open && owner && (
        <aside className="conversation-list" aria-label={t("Danh sách hội thoại")}>
          <div className="conversation-list-heading">
            <div>
              <span className="conversation-kicker">{t("HỘP THƯ HỖ TRỢ")}</span>
              <h3>{t("Tin nhắn")}</h3>
            </div>
            <span className="conversation-count">{threads.length}</span>
          </div>
          <label className="conversation-search">
            <Search size={17} aria-hidden="true" />
            <span className="visually-hidden">{t("Tìm khách hàng")}</span>
            <input
              type="search"
              placeholder={t("Tìm khách hàng")}
              value={query}
              onChange={(event) => search(event.target.value)}
            />
          </label>
          <div className="conversation-items">
            {visibleThreads.map((thread) => (
              <button
                type="button"
                key={thread.id}
                className={`conversation-item${recipient === thread.id ? ' active' : ''}`}
                aria-current={recipient === thread.id ? 'true' : undefined}
                disabled={sending}
                onClick={() => choose(thread.id)}
              >
                <span className="conversation-avatar" aria-hidden="true">{initials(thread.email)}</span>
                <span className="conversation-copy">
                  <span className="conversation-item-top">
                    <strong>{thread.email}</strong>
                    <time>{timeLabel(thread.lastAt)}</time>
                  </span>
                  <span className="conversation-preview">
                    {thread.preview
                      ? `${thread.lastOwner ? t('Bạn: ') : ''}${thread.preview}`
                      : t('Bắt đầu cuộc trò chuyện')}
                  </span>
                </span>
              </button>
            ))}
            {!visibleThreads.length && (
              <div className="conversation-list-empty">
                {threads.length ? t('Không tìm thấy khách hàng.') : t('Chưa có cuộc trò chuyện nào.')}
              </div>
            )}
          </div>
        </aside>
      )}
      {open && (!owner || recipient) && (
        <div className="conversation-pane">
          {owner && selected && (
            <header className="conversation-topbar">
              <button type="button" className="conversation-back" disabled={sending} onClick={() => choose('')} aria-label={t("Quay lại danh sách")}>
                <ArrowLeft size={19} />
              </button>
              <span className="conversation-avatar" aria-hidden="true">{initials(selected.email)}</span>
              <div>
                <strong>{selected.email}</strong>
                <span>{t("Trao đổi với khách hàng")}</span>
              </div>
            </header>
          )}
          <div
            role="log"
            ref={log}
            aria-label={t("Nội dung hội thoại")}
            onScroll={(event) => {
              const box = event.currentTarget
              follow.current = box.scrollHeight - box.clientHeight - box.scrollTop < 64
            }}
          >
            {embedded && !owner && !messages.length && (
              <div className="chat-welcome">
                <span aria-hidden="true"><Flower2 size={28} /></span>
                <h3>{t("Spa có thể giúp gì cho bạn?")}</h3>
                <p>{t("Hỏi về dịch vụ, giờ trống hoặc lịch hẹn của bạn.")}</p>
              </div>
            )}
            {owner && !messages.length && (
              <div className="chat-empty-state">
                <span aria-hidden="true"><MessageCircle size={26} /></span>
                <b>{t("Chưa có tin nhắn")}</b>
                <p>{t("Gửi lời chào để bắt đầu hỗ trợ khách hàng.")}</p>
              </div>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={'chat-message ' + (message.owner === owner ? 'outgoing' : 'incoming')}
              >
                <small>
                  {message.owner === owner ? t('Bạn') : message.owner ? 'Spa' : t('Khách')} ·{' '}
                  <time dateTime={new Date(message.at).toISOString()}>
                    {new Date(message.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </small>
                <p>{message.message}</p>
              </div>
            ))}
          </div>
          {error && <p className="chat-error" role="alert">{t(error)}</p>}
          <form
            className="chat-compose"
            onSubmit={async (event) => {
              event.preventDefault()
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
              <span className="visually-hidden">{t("Tin nhắn")}</span>
              <textarea
                placeholder={t("Nhập tin nhắn…")}
                rows={1}
                maxLength={1000}
                required
                value={draft}
                disabled={sending}
                onChange={(event) => edit(event.target.value)}
              />
            </label>
            <button type="submit" aria-label={t("Gửi tin nhắn")} disabled={sending || !draft.trim()}>
              <Send size={18} aria-hidden="true" />
              <span>{sending ? t('Đang gửi') : t('Gửi')}</span>
            </button>
          </form>
        </div>
      )}
      {open && owner && !recipient && (
        <div className="conversation-placeholder">
          <span aria-hidden="true"><MessageCircle size={30} /></span>
          <h3>{t("Chọn một cuộc trò chuyện")}</h3>
          <p>{t("Chọn khách hàng trong danh sách để đọc và trả lời tin nhắn.")}</p>
        </div>
      )}
      {owner && !recipient && open && error && <p className="chat-error" role="alert">{t(error)}</p>}
    </section>
  )
}
