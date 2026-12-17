import { useState } from 'react'
const money = (n) => n.toLocaleString('vi-VN') + 'đ'
const kinds = { month: 'Gói tháng', visits: 'Gói liệu trình', gift: 'Thẻ quà tặng' }
export function ClubAdmin({ api, c }) {
  const [data, D] = useState(),
    [busy, B] = useState(false),
    [msg, M] = useState(''),
    [kind, K] = useState('month'),
    [service, S] = useState(''),
    [plan, P] = useState('')
  const item = c.services.find((x) => String(x.id) === service)
  const selected = data?.plans.find((x) => x.active && x.id === plan)
  async function run(b, form) {
    if (busy) return
    B(true)
    M('')
    try {
      if (b) {
        await api('club', b)
        M('Đã cập nhật.')
        form?.reset()
        if (b.action === 'issue') P('')
        if (b.action === 'plan') {
          K('month')
          S('')
        }
      }
      D(await api('club'))
    } catch (e) {
      M(e.message)
    } finally {
      B(false)
    }
  }
  const active = c.services.filter((x) => x.active && x.unit !== 'cặp')
  function num(label, name, max = 1000000000, min = 1) {
    return (
      <label>
        {label}
        <input type="number" name={name} min={min} max={max} required />
      </label>
    )
  }
  return (
    <details
      className="note"
      onToggle={(e) => {
        if (e.currentTarget.open && !data) run()
      }}
    >
      <summary>Gói tháng, thẻ quà tặng và tự giao ca</summary>
      {msg && <p role="status">{msg}</p>}
      <button className="alt" disabled={busy} onClick={() => run()}>
        {busy ? 'Đang cập nhật…' : 'Làm mới số dư'}
      </button>
      {data && (
        <fieldset disabled={busy} style={{ minWidth: 0 }}>
          <details>
            <summary>Tạo gói và quy định sử dụng</summary>
            <form
              className="editor"
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget,
                  v = Object.fromEntries(new FormData(f))
                run(
                  {
                    action: 'plan',
                    kind,
                    name: v.name,
                    price: +v.price,
                    units: +v.units || 1,
                    credit: +v.credit,
                    service: +service,
                    duration: +v.duration || 0,
                    days: +v.days || 0,
                  },
                  f,
                )
              }}
            >
              <label>
                Loại sản phẩm
                <select value={kind} onChange={(e) => K(e.target.value)}>
                  {Object.entries(kinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tên hiển thị
                <input required name="name" minLength={2} maxLength={80} />
              </label>
              {num('Giá bán (đ)', 'price')}
              {kind !== 'gift' && (
                <>
                  <label>
                    Dịch vụ áp dụng
                    <select required value={service} onChange={(e) => S(e.target.value)}>
                      <option value="">Chọn dịch vụ</option>
                      {active.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Thời lượng
                    <select name="duration" required>
                      {item?.minutes.map((n) => (
                        <option value={n} key={n}>
                          {n} phút
                        </option>
                      ))}
                    </select>
                  </label>
                  {num('Số lượt', 'units', 1000)}
                </>
              )}
              {num(kind === 'gift' ? 'Mệnh giá thẻ (đ)' : 'Giá trị tối đa mỗi lượt (đ)', 'credit')}
              {kind === 'month' ? (
                <p>Hiệu lực một tháng kể từ lúc kích hoạt, không tự gia hạn.</p>
              ) : (
                num('Số ngày hiệu lực · 0 nếu không giới hạn', 'days', 3650, 0)
              )}
              <p>
                Gói trừ một lượt cho một buổi đúng dịch vụ và thời lượng. Khách trả phần chênh lệch.
                Thẻ trừ dần theo số tiền. Thay đổi chính sách bằng cách ngừng bán rồi tạo gói mới.
              </p>
              <button>Tạo và mở bán</button>
            </form>
          </details>
          {data.plans.map((p) => (
            <article key={p.id}>
              <b>
                {p.name} · {money(p.price)}
              </b>
              <p>
                {kinds[p.kind]} ·{' '}
                {p.kind === 'gift'
                  ? money(p.credit)
                  : p.units +
                    ' lượt · ' +
                    c.services.find((x) => x.id === p.service)?.name +
                    ' · ' +
                    p.duration +
                    ' phút · ' +
                    money(p.credit) +
                    '/lượt'}{' '}
                · {p.kind === 'month' ? '1 tháng' : p.days ? p.days + ' ngày' : 'Không hết hạn'}
              </p>
              <button className="alt" onClick={() => run({ action: 'toggle', plan: p.id })}>
                {p.active ? 'Ngừng bán' : 'Mở bán'}
              </button>
            </article>
          ))}
          <details>
            <summary>Xác nhận đã thu và cấp gói</summary>
            <form
              className="editor"
              onSubmit={(e) => {
                e.preventDefault()
                const f = e.currentTarget,
                  v = Object.fromEntries(new FormData(f))
                if (
                  selected &&
                  confirm(
                    'Đã nhận đủ ' +
                      money(selected.price) +
                      ' và cấp ' +
                      selected.name +
                      ' cho mã ' +
                      v.code +
                      '?',
                  )
                )
                  run(
                    {
                      action: 'issue',
                      plan,
                      code: v.code.trim().toUpperCase(),
                      reference: v.reference.trim().toUpperCase(),
                      received: selected.price,
                    },
                    f,
                  )
              }}
            >
              <label>
                Gói đã mua
                <select value={selected ? plan : ''} required onChange={(e) => P(e.target.value)}>
                  <option value="">Chọn gói</option>
                  {data.plans
                    .filter((x) => x.active)
                    .map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.name} · {money(x.price)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Mã thành viên người nhận
                <input name="code" required maxLength={12} minLength={12} />
              </label>
              <label>
                Mã giao dịch duy nhất · 6–48 ký tự
                <input name="reference" required minLength={6} maxLength={48} />
              </label>
              <button>Xác nhận chủ nền tảng đã thu</button>
            </form>
          </details>
          <details>
            <summary>Sổ trả trước · {data.passes.length} gói và thẻ</summary>
            <p>
              Đã thu {money(data.passes.reduce((n, p) => n + p.price, 0))} · Đã hoàn{' '}
              {money(data.passes.reduce((n, p) => n + (p.refund || 0), 0))}. Doanh thu dịch vụ được
              ghi riêng khi hoàn thành.
            </p>
            {data.passes.map((p) => (
              <article key={p.id} style={{ overflowWrap: 'anywhere' }}>
                <b>
                  {p.name} · {p.code}
                </b>
                <p>
                  Thành viên {p.member} · {p.reference} · {money(p.price)}
                </p>
                <p>
                  Còn {p.kind === 'gift' ? money(p.balance) : p.balance + ' lượt'} ·{' '}
                  {p.until ? new Date(p.until).toLocaleString('vi-VN') : 'Không hết hạn'}{' '}
                  {p.hold && ' · Đang giữ cho #' + p.hold.slice(0, 8)}
                </p>
                {data.ledger
                  .filter((x) => x.id === p.id && x.booking)
                  .map((x) => (
                    <p key={x.booking}>
                      #{x.booking.slice(0, 8)} · Đã dùng {money(x.amount)}
                    </p>
                  ))}
                {p.refund && <p>Đã hoàn {money(p.refund)}</p>}
                {!!p.balance && !p.hold && (
                  <button
                    className="alt"
                    onClick={() => {
                      const amount = Number(
                        prompt(
                          'Số tiền đã hoàn thực tế, tối đa ' +
                            money(Math.floor((p.price * p.balance) / p.units)),
                        ),
                      )
                      if (
                        amount &&
                        confirm('Xác nhận đã trả ' + money(amount) + ' và đóng số dư còn lại?')
                      )
                        run({
                          action: 'refund',
                          id: p.id,
                          balance: p.balance,
                          amount,
                          confirm: true,
                        })
                    }}
                  >
                    Ghi hoàn và đóng gói
                  </button>
                )}
              </article>
            ))}
          </details>
          <details>
            <summary>Phân công và xét bậc · 90 ngày</summary>
            <p>
              Ưu tiên khoảng cách, đánh giá, dịch vụ phù hợp, hoàn thành và tải công việc. Chỉ tự
              giao đơn lẻ có tài khoản KTV, tại nhà cần ghim. Đơn nhóm và lịch tuần duyệt tay.
            </p>
            <button
              onClick={() => {
                if (
                  confirm(
                    data.cfg.enabled
                      ? 'Chuyển về duyệt tay?'
                      : 'Cho phép xác nhận tự động ca phù hợp mới?',
                  )
                )
                  run({ action: 'dispatch', enabled: !data.cfg.enabled })
              }}
            >
              {data.cfg.enabled ? 'Tắt tự giao ca' : 'Bật tự giao ca'}
            </button>
            <p>
              Bậc 2 cần 15 ca đã thu, 5 đánh giá, 4,5 sao và 90% hoàn thành. Bậc 3 cần 50 ca, 10
              đánh giá, 4,8 sao và 95%. Duyệt không đổi hoa hồng.
            </p>
            {data.team.map((t) => (
              <article key={t.id}>
                <b>
                  {t.name} · Bậc {data.cfg.levels[t.id] ?? 1}
                </b>
                <p>
                  {t.done} ca · {Math.round(t.rate * 100)}% · {t.count} đánh giá ·{' '}
                  {t.stars.toFixed(1)} sao
                </p>
                {t.level > (data.cfg.levels[t.id] ?? 1) && (
                  <button onClick={() => run({ action: 'level', tech: t.id, level: t.level })}>
                    Duyệt bậc {t.level}
                  </button>
                )}
              </article>
            ))}
          </details>
        </fieldset>
      )}
    </details>
  )
}
