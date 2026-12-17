import { useEffect, useState } from 'react'
import { Tag, Trash2 } from 'lucide-react'

const money = (n) => n.toLocaleString('vi-VN') + 'đ'
export function Promotions({ request }) {
  const [rows, setRows] = useState([])
  const [code, setCode] = useState('')
  const [type, setType] = useState('fixed')
  const [value, setValue] = useState('')
  const [maxUses, setMaxUses] = useState('0')
  const [expires, setExpires] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => request().then(setRows).catch((e) => setError(e.message))
  useEffect(() => void load(), [])
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await request({
        code,
        type,
        value: Number(value),
        maxUses: Number(maxUses),
        expiresAt: expires ? Date.parse(expires + 'T23:59:00+07:00') : null,
        published: new FormData(event.currentTarget).has('published'),
        active: true,
      })
      setCode('')
      setValue('')
      setMaxUses('0')
      setExpires('')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function remove(code) {
    if (!confirm('Xóa mã ' + code + '?')) return
    setBusy(true)
    setError('')
    try {
      await request({ code, remove: true })
      setRows((old) => old.filter((row) => row.code !== code))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <p className="note">Tạo mã giảm tiền hoặc phần trăm. Lượt dùng tối đa bằng 0 nghĩa là không giới hạn.</p>
      <form className="promotion-form" onSubmit={save}>
        <label>Mã khuyến mãi<input required minLength={3} maxLength={24} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Vd: CHAOHE" /></label>
        <div className="grid">
          <label>Kiểu giảm<select value={type} onChange={(e) => setType(e.target.value)}><option value="fixed">Số tiền (đ)</option><option value="percent">Phần trăm (%)</option></select></label>
          <label>Giá trị giảm<input required type="number" min="1" max={type === 'percent' ? 100 : 100000000} value={value} onChange={(e) => setValue(e.target.value)} /></label>
          <label>Số lượt tối đa<input type="number" min="0" max="1000000" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} /></label>
          <label>Hạn dùng<input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>
        </div>
        <label><input type="checkbox" name="published" /> Công khai mã trên trang chủ</label>
        <button disabled={busy}><Tag size={17} />Tạo mã</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows.length ? <p>Chưa có mã khuyến mãi.</p> : rows.map((row) => (
        <article className="promotion-row" key={row.code}>
          <div><strong>{row.code}</strong>{row.published && ' · Công khai'}<small>{row.type === 'fixed' ? money(row.value) : row.value + '%'} · {row.uses}{row.maxUses ? ' / ' + row.maxUses : ''} lượt dùng{row.expiresAt ? ' · hết hạn ' + new Date(row.expiresAt).toLocaleDateString('vi-VN') : ''}</small></div>
          <button className="red" disabled={busy} onClick={() => void remove(row.code)}><Trash2 size={16} />Xóa</button>
        </article>
      ))}
    </>
  )
}
