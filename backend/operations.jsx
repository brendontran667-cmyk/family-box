import { useState, useEffect } from 'react'

export function Operations({ view, api }) {
  const [month, setMonth] = useState(() =>
    new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7),
  )
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [query, search] = useState(''),
    [busy, lock] = useState(false)
  const finance = view === 'costs'
  const path = finance ? 'costs?month=' + month : 'directory'
  useEffect(() => {
    let active = true
    setData(null)
    setError('')
    api(path)
      .then((value) => {
        if (active) setData(value)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [path, api])
  const money = (n) => n.toLocaleString('vi-VN') + ' đ'
  return (
    <section>
      {error && <p role="alert">{error}</p>}
      {finance ? (
        <>
          <label>
            Tháng báo cáo
            <input
              type="month"
              disabled={busy}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          {data?.entries && (
            <>
              <p>
                Phần doanh thu nền tảng {money(data.revenue)} · Lợi nhuận sau chi phí đã nhập{' '}
                {money(data.net)}<br/><small>Tạm tính. Hãy nhập đủ chi phí vận hành, thuế và phí phát sinh trước khi chốt lãi ròng.</small>
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (busy) return
                  const form = e.currentTarget
                  const f = new FormData(form)
                  lock(true)
                  setError('')
                  try {
                    const signature = JSON.stringify([...f])
                    if (form.dataset.signature !== signature) {
                      form.dataset.signature = signature
                      form.dataset.id = crypto.randomUUID()
                    }
                    setData(
                      await api(path, {
                        id: form.dataset.id,
                        amount: Number(f.get('amount')),
                        label: f.get('label'),
                        day: f.get('day'),
                      }),
                    )
                    form.reset()
                    delete form.dataset.signature
                  } catch (err) {
                    setError(err.message)
                  } finally {
                    lock(false)
                  }
                }}
              >
                <label>
                  Ngày chi
                  <input
                    type="date"
                    name="day"
                    required
                    min={month + '-01'}
                    max={new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0))
                      .toISOString()
                      .slice(0, 10)}
                  />
                </label>
                <label>
                  Nội dung chi
                  <input name="label" required minLength={2} maxLength={100} />
                </label>
                <label>
                  Số tiền (đồng)
                  <input name="amount" required type="number" min="1" max="10000000000" />
                </label>
                <button disabled={busy}>Ghi khoản chi</button>
              </form>
              {data.entries.map((e) => (
                <p key={e.id}>
                  {e.day} · {e.label} · {money(e.amount)}
                </p>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <label>
            Tìm khách theo tên, email hoặc số điện thoại
            <input value={query} onChange={(e) => search(e.target.value)} />
          </label>
          {Array.isArray(data) &&
            data
              .filter((c) =>
                [c.email, c.name, c.phone]
                  .join(' ')
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              )
              .map((c) => (
                <article key={c.id}>
                  <strong>{c.name || c.email}</strong>
                  <p>
                    {c.email} · {c.phone}
                  </p>
                  <p>
                    {c.visits} buổi đã thu · {money(c.sales)} · {c.cancelled} đơn hủy
                  </p>
                </article>
              ))}
        </>
      )}
    </section>
  )
}
