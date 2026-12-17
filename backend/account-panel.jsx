import { useEffect, useState } from 'react'
import { Pencil, Trash2, UserPlus } from 'lucide-react'

const labels = { customer: 'Khách hàng', technician: 'Kỹ thuật viên', partner: 'Đối tác spa', dispatcher: 'Điều phối viên' }
const blank = { email: '', name: '', role: 'customer', disabled: false, password: '', techId: '', spaId: '', approveEmail: false }

export function AccountPanel({ api, c, changed }) {
  const [users, setUsers] = useState([])
  const [next, setNext] = useState(null)
  const [draft, edit] = useState(null)
  const [search, filter] = useState('')
  const [busy, lock] = useState(false)
  const [error, fail] = useState('')
  const [note, tell] = useState('')
  async function load(page = '') {
    lock(true)
    try {
      const result = await api('accounts' + (page ? '?page=' + encodeURIComponent(page) : ''))
      setUsers(old => page ? [...old, ...result.users] : result.users)
      setNext(result.nextPageToken)
    } catch (e) { fail(e.message) } finally { lock(false) }
  }
  useEffect(() => { void load() }, [])
  const patch = values => edit(old => ({ ...old, ...values }))
  function open(user) {
    fail(''); tell('')
    edit(user ? { ...user, password: '', techId: user.techId ?? '', spaId: user.spaId ?? '', approveEmail: false } : { ...blank })
  }
  async function save(event) {
    event.preventDefault()
    if (busy) return
    lock(true); fail(''); tell('')
    try {
      const body = { ...draft, action: draft.uid ? 'update' : 'create',
        techId: draft.techId === '' ? null : Number(draft.techId),
        spaId: draft.spaId === '' ? null : Number(draft.spaId) }
      await api('accounts', body)
      edit(null)
      tell('Đã lưu tài khoản.')
      changed()
      await load()
    } catch (e) { fail(e.message) } finally { lock(false) }
  }
  async function remove(user) {
    if (!confirm('Xóa vĩnh viễn tài khoản ' + user.email + '? Lịch hẹn và doanh thu cũ được giữ lại.')) return
    lock(true); fail(''); tell('')
    try {
      await api('accounts', { action: 'delete', uid: user.uid })
      tell('Đã xóa tài khoản.')
      if (draft?.uid === user.uid) edit(null)
      changed()
      await load()
    } catch (e) { fail(e.message) } finally { lock(false) }
  }
  const shown = users.filter(u => [u.email, u.name, u.protected ? 'Chủ nền tảng' : labels[u.role]].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    <h2>Quản lý tài khoản</h2>
    <p className="note">Tạo tài khoản với mật khẩu để người dùng đăng nhập ngay. Hãy gửi mật khẩu qua kênh riêng an toàn. Chỉ chủ nền tảng có quyền quản lý.</p>
    {error && <p role="alert" className="warning">{error}</p>}
    {note && <p role="status" className="note">{note}</p>}
    {draft ? <form className="editor" onSubmit={save}>
      <h3>{draft.uid ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản'}</h3>
      <div className="grid">
        <label>Email<input type="email" required maxLength={254} value={draft.email} onChange={e => patch({ email: e.target.value })} /></label>
        <label>Họ tên<input maxLength={80} value={draft.name} onChange={e => patch({ name: e.target.value })} /></label>
        <label>{draft.uid ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu ban đầu'}
          <input type="password" autoComplete="new-password" required={!draft.uid} minLength={8} maxLength={128}
            value={draft.password} onChange={e => patch({ password: e.target.value })} /></label>
        <label>Vai trò<select value={draft.role} onChange={e => patch({ role: e.target.value, techId: '', spaId: '' })}>
          {Object.entries(labels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>
        {draft.role === 'technician' && <label>Hồ sơ KTV
          <select required value={draft.techId} onChange={e => patch({ techId: e.target.value })}>
            <option value="">Chọn hồ sơ KTV</option>
            {c.staff.filter(t => t.active && (!t.loginEmail || t.loginEmail.toLowerCase() === draft.email.toLowerCase() ||
              (draft.uid && t.id === draft.techId))).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select><small>Thêm hồ sơ trong mục Kỹ thuật viên nếu chưa có.</small>
        </label>}
        {draft.role === 'partner' && <label>Spa được quản lý
          <select required value={draft.spaId} onChange={e => patch({ spaId: e.target.value })}>
            <option value="">Chọn spa</option>
            {c.spas.filter(s => s.active && !s.deleted).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>}
      </div>
      <label className="check"><input type="checkbox" checked={draft.disabled} onChange={e => patch({ disabled: e.target.checked })} /> Khóa tài khoản</label>
      {draft.uid && !draft.verified && <label className="check"><input type="checkbox" checked={draft.approveEmail}
        onChange={e => patch({ approveEmail: e.target.checked })} /> Chủ nền tảng xác nhận email và cho phép đăng nhập ngay</label>}
      <div className="actions"><button disabled={busy}>Lưu tài khoản</button>
        <button type="button" className="alt" disabled={busy} onClick={() => { edit(null); fail('') }}>Hủy</button></div>
    </form> : <div className="spread filters">
      <label>Tìm tài khoản<input type="search" value={search} onChange={e => filter(e.target.value)} placeholder="Tên, email hoặc vai trò" /></label>
      <button disabled={busy} onClick={() => open(null)}><UserPlus size={17}/> Thêm tài khoản</button>
    </div>}
    {shown.map(u => <article key={u.uid}>
      <div className="spread"><div><h3>{u.name || u.email}</h3><p>{u.email} · {u.protected ? 'Chủ nền tảng' : labels[u.role] || u.role}</p>
        <small>{u.disabled ? 'Đã khóa' : u.verified ? 'Đang hoạt động' : 'Chưa xác minh email'}{u.protected ? ' · Được bảo vệ' : ''}</small></div>
        {!u.protected && <div className="row">
          <button className="alt" disabled={busy} onClick={() => open(u)}><Pencil size={16}/> Sửa</button>
          <button className="red" disabled={busy} onClick={() => remove(u)}><Trash2 size={16}/> Xóa</button>
        </div>}
      </div>
    </article>)}
    {!shown.length && !busy && <p>Chưa có tài khoản phù hợp trong danh sách đã tải.</p>}
    {next && <button className="alt" disabled={busy} onClick={() => load(next)}>Tải thêm tài khoản</button>}
  </>
}
