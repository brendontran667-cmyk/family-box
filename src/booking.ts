export type Mode = 'home' | 'spa'
export const modes = { home: 'Tại nhà', spa: 'Tại spa' }
export const areas = ['Quận 1', 'Quận 3', 'Bình Thạnh'] as const
export type Area = (typeof areas)[number]
export const spas = ['An Nhiên Spa', 'Mộc Spa', 'Vườn Thư Thái']
export const staff = [
  { name: 'Thảo Linh', area: 0, skills: [0, 1, 3], years: 5 },
  { name: 'Bảo Anh', area: 0, skills: [0, 1, 2], years: 3 },
  { name: 'Mai Chi', area: 1, skills: [0, 2, 3], years: 6 },
  { name: 'Thanh Trúc', area: 1, skills: [0, 1, 2, 3], years: 4 },
  { name: 'Ngọc Hà', area: 2, skills: [0, 1, 2], years: 4 },
  { name: 'Minh Thư', area: 2, skills: [0, 1, 3], years: 5 },
]
export const services = [
  {
    name: 'Massage toàn thân',
    description: 'Thư giãn toàn thân với dầu massage và lực tay tùy chọn.',
    minutes: [60, 90, 120],
    home: [480, 640, 800],
    spa: [420, 560, 720],
  },
  {
    name: 'Massage cổ vai gáy',
    description: 'Tập trung vào vùng cổ, vai và lưng trên sau ngày dài làm việc.',
    minutes: [60, 90],
    home: [520, 690],
    spa: [460, 610],
  },
  {
    name: 'Massage chân',
    description: 'Ngâm chân thảo mộc, thư giãn bàn chân và bắp chân.',
    minutes: [60, 90],
    home: [360, 490],
    spa: [320, 430],
  },
  {
    name: 'Massage đá nóng',
    description: 'Kết hợp massage toàn thân với đá ấm. Giá đã gồm bộ đá nóng.',
    minutes: [60, 90, 120],
    home: [560, 720, 880],
    spa: [500, 640, 800],
  },
]
export function price(id: number, mode: Mode, duration: number) {
  const service = services[id]
  return service[mode][service.minutes.indexOf(duration)] * 1000
}
export const money = (value: number) => value.toLocaleString('vi-VN') + 'đ'

const dayMs = 86400000
const minuteMs = 60000
export function dateOptions(now: number) {
  return Array.from({ length: 7 }, (_, index) =>
    new Date(now + 7 * 60 * minuteMs + index * dayMs).toISOString().slice(0, 10),
  )
}
export function dayLabel(day: string, today: string) {
  const date = new Date(day + 'T00:00:00Z')
  const shortDate = day.slice(8) + '/' + day.slice(5, 7)
  return (
    (day === today
      ? 'Hôm nay'
      : ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][date.getUTCDay()]) +
    ', ' +
    shortDate
  )
}
export const hours = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00']
export const timestamp = (day: string, hour: string) => Date.parse(day + 'T' + hour + ':00+07:00')

export type Search = {
  mode: Mode
  area: Area
  service: number
  duration: number
  day: string
  hour: string
}
export type Booking = Search & { person: number }
export function openSlot(candidate: Booking, bookings: Booking[], now: number) {
  const { person, area, service, mode, day, hour, duration } = candidate
  const start = timestamp(day, hour)
  const end = start + duration * minuteMs
  const tech = staff[person]
  if (
    !tech ||
    areas[tech.area] !== area ||
    !tech.skills.includes(service) ||
    !services[service].minutes.includes(duration) ||
    !hours.includes(hour) ||
    !Number.isFinite(start) ||
    start < now + (mode === 'home' ? 60 : 15) * minuteMs ||
    end > timestamp(day, '22:00')
  )
    return false
  // Stagger the sample shifts. Each demo spa has one reservable room.
  if ((Number(day.slice(8)) + person + hours.indexOf(hour)) % 3 === 0) return false
  return bookings.every((other) => {
    const sameTech = person === other.person
    const sameRoom = mode === 'spa' && other.mode === 'spa' && other.area === area
    const buffer =
      sameTech && (mode === 'home' || other.mode === 'home') ? 45 : sameRoom || sameTech ? 15 : 0
    const otherStart = timestamp(other.day, other.hour)
    // A demo customer cannot attend two appointments at once either.
    return (
      end + buffer * minuteMs <= otherStart ||
      otherStart + (other.duration + buffer) * minuteMs <= start
    )
  })
}
export function slots(search: Search, person: number, bookings: Booking[], now: number) {
  return (search.hour ? [search.hour] : hours).filter((hour) =>
    openSlot({ ...search, person, hour }, bookings, now),
  )
}
export function firstDay(search: Search, bookings: Booking[], now: number) {
  return (
    dateOptions(now).find((day) =>
      staff.some((_, i) => slots({ ...search, day }, i, bookings, now).length),
    ) || dateOptions(now)[0]
  )
}
export function cancelCost(booking: Booking, now: number) {
  const left = (timestamp(booking.day, booking.hour) - now) / minuteMs
  return (
    price(booking.service, booking.mode, booking.duration) *
    (left > 120 ? 0 : left >= 30 ? 0.2 : 0.5)
  )
}
