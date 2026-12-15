import { catalog, dateOptions, hours, type Booking } from './booking'
import { useState } from 'react'
import { api, type Session } from './api'

export function Policies() {
  const c = catalog
  const rows = [
    [
      'Đặt và đổi lịch',
      'Cung cấp thông tin liên hệ chính xác. Yêu cầu mới cần spa xác nhận. Đổi giờ giữ nguyên giá và dịch vụ, chỉ có hiệu lực khi được duyệt. Hãy kiểm tra Lịch hẹn của tôi trước khi đi.',
    ],
    [
      'Hủy lịch',
      'Đơn chờ duyệt được hủy miễn phí. Với đơn đã xác nhận, hủy trước hơn ' +
        c.early +
        ' phút được miễn phí, từ ' +
        c.late +
        ' đến ' +
        c.early +
        ' phút dự kiến ' +
        c.fee +
        '%, dưới ' +
        c.late +
        ' phút dự kiến ' +
        c.lateFee +
        '%. Website không tự trừ tiền.',
    ],
    [
      'Giá và thanh toán',
      'Thanh toán trực tiếp sau buổi theo giá đã xác nhận. Tip tùy chọn. Mọi thay đổi dịch vụ hoặc chi phí cần được hai bên thống nhất trước.',
    ],
    [
      'Quyền riêng tư',
      'Email, tên, điện thoại, địa chỉ, ghim tùy chọn và lịch hẹn được dùng để xác thực, liên hệ, điều phối và đối soát. Dữ liệu đặt lịch được lưu trên Firestore tại Singapore. Khi bật email thông báo, Resend xử lý email, mã đơn, giờ và trạng thái. Liên hệ spa để yêu cầu xem, sửa hoặc xóa dữ liệu.',
    ],
    [
      'Ứng xử và hỗ trợ',
      'Khách và kỹ thuật viên cần tôn trọng riêng tư, giữ vệ sinh và có quyền dừng buổi khi không an toàn. Không quấy rối hoặc yêu cầu dịch vụ ngoài thỏa thuận. Để khiếu nại hoặc đề nghị hoàn tiền, liên hệ spa kèm mã đơn để đối chiếu thực tế.',
    ],
  ]
  return (
    <section className="policies">
      {rows.map(([label, copy]) => (
        <details key={label}>
          <summary>{label}</summary>
          <p>{copy}</p>
        </details>
      ))}
      <small>
        Phiên bản 2026-12-v1 · <a href={'tel:' + c.phone}>{c.phone}</a>
      </small>
    </section>
  )
}
export function ChangeTime({
  b,
  session,
  refresh,
}: {
  b: Booking
  session: Session
  refresh: () => void
}) {
  const [error, fail] = useState(''),
    [busy, set] = useState(false)
  return (
    <details className="policies">
      <summary>Đổi lịch</summary>
      <p>
        Giữ nguyên lịch cũ, dịch vụ và giá cho tới khi spa duyệt giờ mới. Hệ thống kiểm tra chỗ
        trống khi gửi.
      </p>
      <form
        className="entry"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          const data = new FormData(e.currentTarget)
          set(true)
          fail('')
          try {
            await api('/bookings/' + b.id + '/move', session, {
              day: data.get('day'),
              hour: data.get('hour'),
            })
            refresh()
          } catch (err) {
            fail((err as Error).message)
          } finally {
            set(false)
          }
        }}
      >
        <label>
          Ngày mới
          <select name="day" defaultValue={b.day}>
            {dateOptions(Date.now()).map((d) => (
              <option key={d} value={d}>
                {d.split('-').reverse().join('/')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Giờ mới
          <select name="hour" defaultValue={b.hour}>
            {hours.map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </label>
        {error && (
          <p role="alert" className="warning">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary">
          Gửi yêu cầu đổi giờ
        </button>
      </form>
    </details>
  )
}
