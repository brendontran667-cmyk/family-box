import { CalendarDays, Store, UserRound } from 'lucide-react'

const roles = {
  admin: [
    CalendarDays,
    'Chủ nền tảng',
    'Điều phối lịch hẹn, quản lý dịch vụ và theo dõi doanh thu.',
  ],
  partner: [Store, 'Đối tác', 'Quản lý lịch hẹn, dịch vụ và đội ngũ tại tiệm của bạn.'],
  team: [UserRound, 'Kỹ thuật viên', 'Xem ca làm, cập nhật lịch tuần và theo dõi thu nhập.'],
}
export function Mark() {
  return <img className="tn-mark" src="/tn-logo.png" alt="" width="44" height="60" />
}

export function PortalLogin({ role, brand, title, children, help }) {
  const [Icon, label, description] = roles[role]
  return (
    <main className="entry">
      <div className="entry-frame">
        <div className="entry-photo">
          <div className="entry-brand">
            <Mark />
            {brand}
          </div>
          <div className="entry-caption">
            <span>
              Chạm vào <em>bình yên</em>
            </span>
            <p>{description}</p>
          </div>
        </div>
        <section className="entry-form">
          <div className="role-label">
            <Icon size={17} />
            {label}
          </div>
          <h1>{title}</h1>
          {children}
          {help && <p className="entry-help">{help}</p>}
        </section>
      </div>
    </main>
  )
}
