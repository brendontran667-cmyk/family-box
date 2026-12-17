import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { allocation, share, coverage, km } from './allocation.js'
const money = (n) => n.toLocaleString('vi-VN') + 'đ'
const valid = (p) =>
  Number.isFinite(p.lat) &&
  Number.isFinite(p.lng) &&
  Math.abs(p.lat) <= 85 &&
  Math.abs(p.lng) <= 180
export function Coverage({ c }) {
  const [filter, select] = useState('')
  const service = c.services.find((s) => String(s.id) === filter)
  return (
    <details className="note">
      <summary>Phân vùng và kiểm tra nhân sự</summary>
      <label>
        Lọc theo dịch vụ
        <select value={filter} onChange={(e) => select(e.target.value)}>
          <option value="">Tất cả dịch vụ</option>
          {c.services
            .filter((s) => s.active)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      {c.areas
        .filter((a) => a.active)
        .map((a) => {
          const team = coverage(c, a, service?.id)
          const show = (list) =>
            list.length ? list.map((t) => t.name).join(', ') : <strong>⚠ Chưa có KTV</strong>
          return (
            <article key={a.id}>
              <b>
                {a.name} · {a.radius} km
              </b>
              {service?.homeAvailable !== false && (
                <p>Tại nhà · {show(team.filter((t) => t.home))}</p>
              )}
              {service?.spaAvailable !== false &&
                c.spas
                  .filter(
                    (s) =>
                      s.active && s.area === a.id && (!service || s.services.includes(service.id)),
                  )
                  .map((s) => (
                    <p key={s.id}>
                      {s.name} ·{' '}
                      {show(
                        team.filter((t) => {
                          const profile = s.profiles?.find((p) => p.id === t.id)
                          return (
                            t.spas.includes(s.id) &&
                            !profile?.removed &&
                            !profile?.paused &&
                            (!service ||
                              !profile?.services ||
                              profile.services.includes(service.id))
                          )
                        }),
                      )}
                    </p>
                  ))}
            </article>
          )
        })}
      <small>
        Chỉ tính người đang nhận lịch. Cần kiểm tra ca và phòng theo giờ trước khi duyệt.
      </small>
      {c.staff.map((t) => (
        <p key={t.id}>
          <b>{t.name}</b> · {t.services.length} dịch vụ ·{' '}
          {t.active && !t.paused ? 'Đang nhận' : 'Tạm ngừng'}
          <br />
          {c.areas
            .filter((a) => t.areas.includes(a.id))
            .map((a) => a.name)
            .join(', ')}{' '}
          ·{' '}
          {c.spas
            .filter((s) => t.spas.includes(s.id))
            .map((s) => s.name)
            .join(', ') || 'Chưa gán tiệm'}
        </p>
      ))}
    </details>
  )
}
export function Preview({ c, v }) {
  const [amount, A] = useState(500000),
    [tip, T] = useState(0),
    [count, N] = useState(1),
    [id, S] = useState(''),
    [repeat, R] = useState(false)
  const spa = c.spas.find((s) => s.id === Number(id) && id !== '' && v.spas.includes(s.id))
  const returning = !!spa && repeat
  const rate = v.share ?? c.share
  const split = allocation(amount, rate, spa?.share ?? 0, returning ? (c.returnFee ?? 5) : null)
  return (
    <details className="note">
      <summary>
        Xem thử chia tiền · {rate}% {v.share == null ? 'mặc định' : 'riêng'}
      </summary>
      <p>Giả định đây là KTV chính. Chỉ để kiểm tra, không tạo phiếu.</p>
      <label>
        Nơi phục vụ thử
        <select value={spa ? id : ''} onChange={(e) => S(e.target.value)}>
          <option value="">Không tính phần tiệm</option>
          {c.spas
            .filter((s) => v.spas.includes(s.id))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.share}%
              </option>
            ))}
        </select>
      </label>
      {spa && (
        <label className="check">
          <input type="checkbox" checked={repeat} onChange={(e) => R(e.target.checked)} />
          Đặt lại đủ điều kiện · KTV 50%
        </label>
      )}
      <div className="grid">
        {[
          ['Tiền dịch vụ thử', amount, A],
          ['Tip thử', tip, T],
        ].map(([title, value, set]) => (
          <label key={title}>
            {title}
            <input
              type="number"
              min="0"
              value={value}
              onChange={(e) => set(Math.min(1e9, Math.max(0, Math.floor(+e.target.value))))}
            />
          </label>
        ))}
        <label>
          Số khách thử
          <select value={count} onChange={(e) => N(+e.target.value)}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      {!returning && rate + (spa?.share ?? 0) > 100 ? (
        <p role="alert">Tổng tỷ lệ vượt 100%.</p>
      ) : (
        <>
          <p>
            Chủ nền tảng thu {money(amount + tip)} · Giữ lại {money(split.platform)} · Trả tiệm{' '}
            {money(split.spa)}
          </p>
          {Array.from({ length: count }, (_, i) => (
            <p key={i}>
              KTV {i === 0 ? 'chính' : i + 1} · {money(share(split.tech, count, i))} + tip{' '}
              {money(share(tip, count, i))}
            </p>
          ))}
        </>
      )}
    </details>
  )
}
export function PointEditor({ v, c, zone, apply }) {
  const [open, O] = useState(false),
    [test, P] = useState(null),
    [mode, M] = useState(zone ? 'test' : 'set')
  const node = useRef(null),
    map = useRef(null),
    handler = useRef(null)
  handler.current = (e) => {
    const point = { lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }
    if (valid(point)) mode === 'test' ? P(point) : apply(point)
  }
  useEffect(() => {
    if (!open) return
    const m = L.map(node.current, { scrollWheelZoom: false }).setView(valid(v) ? v : c.areas[0], 13)
    map.current = m
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(m)
    m.on('click', (e) => handler.current(e))
    return () => {
      m.remove()
      map.current = null
    }
  }, [open])
  useEffect(() => {
    if (!open || !map.current || !valid(v)) return
    const layer = L.layerGroup().addTo(map.current)
    if (zone && v.radius > 0) {
      const circle = L.circle(v, {
        radius: v.radius * 1000,
        color: '#16644d',
        weight: 2,
        interactive: false,
      }).addTo(layer)
      map.current.fitBounds(circle.getBounds(), { padding: [12, 12] })
    }
    L.circleMarker(v, { interactive: false, radius: 7, color: '#134d38', fillOpacity: 1 }).addTo(
      layer,
    )
    if (test)
      L.circleMarker(test, {
        interactive: false,
        radius: 7,
        color: '#aa4320',
        fillOpacity: 1,
      }).addTo(layer)
    return () => layer.remove()
  }, [open, v.lat, v.lng, v.radius, test, zone])
  const areas = c.areas.filter((a) => a.active && (v.areas || []).includes(a.id))
  const origin = valid(v)
  return (
    <section>
      <button type="button" className="alt" onClick={() => O(!open)}>
        {open ? 'Đóng bản đồ' : zone ? 'Xem tâm và thử bán kính' : 'Ghim điểm xuất phát'}
      </button>
      {origin && (
        <p>
          {v.lat}, {v.lng}
        </p>
      )}
      {!origin && <p>Chưa có tọa độ hợp lệ.</p>}
      {!zone && origin && areas.some((a) => km(a, v) < 0.001) && (
        <p>Điểm xuất phát trùng tâm vùng. Hãy kiểm tra lại.</p>
      )}
      {!zone && origin && areas.length > 0 && areas.every((a) => km(a, v) > a.radius) && (
        <p>Điểm xuất phát nằm ngoài các vùng đã chọn.</p>
      )}
      {open && (
        <>
          <div className="row">
            <button type="button" aria-pressed={mode === 'set'} onClick={() => M('set')}>
              {zone ? 'Đổi tâm' : 'Đổi ghim'}
            </button>
            <button type="button" aria-pressed={mode === 'test'} onClick={() => M('test')}>
              Thử điểm khách
            </button>
          </div>
          <p>
            {mode === 'test'
              ? 'Chạm bản đồ để thử điểm khách, không thay đổi tọa độ đã chọn.'
              : 'Chạm để cập nhật ghim xanh. Bấm lưu hồ sơ để áp dụng.'}
          </p>
          <div
            className="trip-map"
            ref={node}
            style={{ height: 260, zIndex: 0, position: 'relative', overflow: 'hidden' }}
          />
          <div className="grid">
            {['lat', 'lng'].map((k) => (
              <label key={k}>
                {k === 'lat' ? 'Vĩ độ' : 'Kinh độ'}
                <input
                  type="number"
                  step="any"
                  value={v[k] ?? ''}
                  onChange={(e) => apply({ [k]: e.target.value === '' ? null : +e.target.value })}
                />
              </label>
            ))}
          </div>
          {test && origin && (
            <p role="status">
              {km(v, test).toFixed(3)} km đường thẳng ·{' '}
              {zone
                ? km(v, test) <= v.radius
                  ? 'Trong vùng'
                  : 'Ngoài vùng'
                : 'Thứ tự theo khoảng cách, chưa xét ca và dịch vụ'}
            </p>
          )}
          {!zone && test && (
            <ol>
              {[...c.staff.filter((t) => t.id !== v.id), v]
                .filter(
                  (t) =>
                    t.active &&
                    !t.paused &&
                    t.home &&
                    valid(t) &&
                    areas.some((a) => t.areas.includes(a.id) && km(a, test) <= a.radius),
                )
                .sort((a, b) => km(a, test) - km(b, test))
                .map((t) => (
                  <li key={t.id}>
                    {t.name || 'KTV mới'} · {km(t, test).toFixed(2)} km
                  </li>
                ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
