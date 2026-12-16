import { useEffect, useState } from 'react'
import { Shield, Trash2 } from 'lucide-react'

export function AccessPanel({ request, spas }) {
  const [users, setUsers] = useState([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('dispatcher')
  const [spaId, setSpaId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => request().then(setUsers).catch((e) => setError(e.message))
  useEffect(() => void load(), [])
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      setUsers(await request({ email, role, spaId: spaId === '' ? null : Number(spaId) }))
      setEmail('')
      setSpaId('')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function remove(email) {
    if (!confirm('Thu hồi quyền của ' + email + '?')) return
    setBusy(true)
    try {
      setUsers(await request({ email, remove: true }))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <p className="note">Điều phối viên quản lý lịch đặt. Đối tác chỉ xem và xử lý lịch tại spa được gán. Tài khoản cần đăng nhập bằng email đã xác minh.</p>
      <form className="access-form" onSubmit={save}>
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value.toLowerCase())} placeholder="ten@example.com" /></label>
        <label>Vai trò<select value={role} onChange={(e) => setRole(e.target.value)}><option value="dispatcher">Điều phối viên</option><option value="partner">Đối tác spa</option></select></label>
        {role === 'partner' && <label>Spa<select required value={spaId} onChange={(e) => setSpaId(e.target.value)}><option value="">Chọn spa</option>{spas.filter((spa) => spa.active).map((spa) => <option key={spa.id} value={spa.id}>{spa.name}</option>)}</select></label>}
        <button disabled={busy}><Shield size={16} />Cấp quyền</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {users.map((user) => (
        <article className="promotion-row" key={user.email}>
          <div><strong>{user.email}</strong><small>{user.role === 'dispatcher' ? 'Điều phối viên' : 'Đối tác · ' + (spas.find((spa) => spa.id === user.spaId)?.name ?? 'Spa đã gỡ')}</small></div>
          <button className="red" disabled={busy} onClick={() => void remove(user.email)}><Trash2 size={16} />Thu hồi</button>
        </article>
      ))}
    </>
  )
}
