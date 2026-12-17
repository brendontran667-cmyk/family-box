import { useEffect, useState } from 'react'
import { t } from './i18n'

export function orderId(value: unknown): string {
  return typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value)
    ? value
    : ''
}
export function useLinkedOrder() {
  const [id, set] = useState(() => orderId(new URLSearchParams(location.search).get('booking')))
  useEffect(() => {
    const url = new URL(location.href)
    if (url.searchParams.has('booking')) {
      url.searchParams.delete('booking')
      history.replaceState(history.state, '', url)
    }
  }, [])
  return [id, set] as const
}
export function LinkedOrder({
  id,
  rows,
  clear,
}: {
  id: string
  rows: { id: string }[]
  clear: () => void
}) {
  if (!id) return null
  return (
    <section className="notice" role="status">
      {rows.some((x) => x.id === id)
        ? '#' + id.slice(0, 8).toUpperCase()
        : t('Lịch không còn khả dụng cho tài khoản này.')}{' '}
      <button className="link" type="button" onClick={clear}>
        {t('Xem tất cả lịch')}
      </button>
    </section>
  )
}
