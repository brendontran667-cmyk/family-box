import { useEffect, useState } from 'react'

async function resize(file) {
  if (!file || file.size > 8000000 || !/^image\/(png|jpeg|webp)$/.test(file.type))
    throw Error('Chọn PNG, JPEG hoặc WebP tối đa 8 MB.')
  const bitmap = await createImageBitmap(file)
  try {
    const images = {}
    for (const n of [180, 192, 512]) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = n
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff4e9'
      ctx.fillRect(0, 0, n, n)
      const scale = n / Math.max(bitmap.width, bitmap.height)
      const w = bitmap.width * scale,
        h = bitmap.height * scale
      ctx.drawImage(bitmap, (n - w) / 2, (n - h) / 2, w, h)
      images[n] = canvas.toDataURL('image/png').split(',')[1]
    }
    return images
  } finally {
    bitmap.close()
  }
}
const portals = { guest: 'Khách hàng', admin: 'Quản trị', partner: 'Đối tác', team: 'Kỹ thuật viên' }
export function OwnerSettings({ api, kind }) {
  const [app, select] = useState('guest')
  return <article>
    <h2>{kind === 'payout' ? 'Tài khoản nhận tiền của chủ nền tảng' : 'Biểu tượng ứng dụng'}</h2>
    {kind === 'appIcon' && <label>Chọn ứng dụng
      <select value={app} onChange={e => select(e.target.value)}>
        {Object.entries(portals).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>}
    <SettingsForm key={app} api={api} kind={kind} app={app} />
  </article>
}
function SettingsForm({ api, kind, app }) {
  const endpoint = app === 'guest' ? kind : kind + '?app=' + app
  const [data, set] = useState(null),
    [busy, lock] = useState(false),
    [msg, tell] = useState('')
  const bank = kind === 'payout'
  useEffect(() => {
    api(endpoint)
      .then(set)
      .catch((e) => tell(e.message))
  }, [api, endpoint])
  async function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    const info = new FormData(form)
    const reset = e.nativeEvent.submitter?.name === 'reset'
    if (
      busy ||
      !confirm(
        reset
          ? bank ? 'Tắt cấu hình này?' : 'Khôi phục biểu tượng mặc định cho ' + portals[app] + '?'
          : bank
            ? 'Đã đối chiếu đúng số tài khoản, ngân hàng và người nhận? Thông tin sẽ hiện cho khách có đơn đã xác nhận.'
            : 'Đổi biểu tượng cho ' + portals[app] + '?',
      )
    )
      return
    lock(true)
    try {
      const body = bank
        ? { ...Object.fromEntries(info), enabled: !reset }
        : reset
          ? { reset: true }
          : { images: await resize(info.get('image')) }
      set(await api(endpoint, { ...body, version: data.version }))
      tell('Đã lưu.')
    } catch (err) {
      tell(err.message)
    } finally {
      lock(false)
    }
  }
  return (
    <>
      {data && (
        <form key={data.version} onSubmit={submit}>
          {bank ? (
            <>
              {!data.enabled && (
                <p>
                  Chưa bật. Mẫu xem trước · KHÔNG CHUYỂN TIỀN
                  <br />
                  NGÂN HÀNG MẪU · 0000000000 · CHỦ TÀI KHOẢN MẪU
                </p>
              )}
              <label>
                Ngân hàng
                <input required maxLength={90} name="bank" defaultValue={data.bank} />
              </label>
              <label>
                Số tài khoản
                <input
                  required
                  inputMode="numeric"
                  pattern="[0-9]{5,30}"
                  name="account"
                  defaultValue={data.account}
                />
              </label>
              <label>
                Tên chủ tài khoản
                <input required maxLength={90} name="recipient" defaultValue={data.recipient} />
              </label>
              <small>
                Chỉ hiện cho khách có đơn đã xác nhận và chưa thu. Bạn tự kiểm tra giao dịch trước
                khi ghi thu.
              </small>
            </>
          ) : (
            <>
              <img
                width="80"
                height="80"
                alt="Biểu tượng hiện tại"
                src={'/install/' + app + '/180.png?v=' + data.version}
              />
              <p>
                Chỉ đổi biểu tượng cho ứng dụng đã chọn. Dùng ảnh vuông. Có thể cần cài lại để
                thấy ảnh mới.
              </p>
              <input name="image" type="file" required accept="image/png,image/jpeg,image/webp" />
            </>
          )}
          <button disabled={busy}>
            {bank ? 'Lưu và bật nhận chuyển khoản' : 'Lưu biểu tượng'}
          </button>
          {data.enabled && (
            <button name="reset" formNoValidate className="alt" disabled={busy}>
              {bank ? 'Tắt và xóa thông tin' : 'Dùng biểu tượng mặc định'}
            </button>
          )}
        </form>
      )}
      {msg && <p role="status">{msg}</p>}
    </>
  )
}
