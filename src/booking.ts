export type Mode = 'home' | 'spa'
export const modes = { home: 'Tại nhà', spa: 'Tại spa' }
export const areas = ['Quận 1', 'Quận 3', 'Bình Thạnh'] as const
export type Area = (typeof areas)[number]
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
export type Point = { lat: number; lng: number }
export type Booking = Search & {
  id: string
  price: number
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled'
  technician: string | null
  venue: string | null
  address: string | null
}
export function validPoint(lat: unknown, lng: unknown) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    lat >= 10.74 &&
    lat <= 10.86 &&
    lng >= 106.65 &&
    lng <= 106.755
  )
}
export function available(search: Search, now: number) {
  const { mode, area, service, duration, day, hour } = search
  if (
    !['home', 'spa'].includes(mode) ||
    !areas.includes(area) ||
    !Number.isInteger(service) ||
    !services[service]?.minutes.includes(duration) ||
    !dateOptions(now).includes(day) ||
    !hours.includes(hour)
  )
    return false
  const start = timestamp(day, hour)
  return (
    start >= now + (mode === 'home' ? 60 : 15) * minuteMs &&
    start + duration * minuteMs <= timestamp(day, '22:00')
  )
}
export function slots(search: Search, now: number) {
  return (search.hour ? [search.hour] : hours).filter((hour) => available({ ...search, hour }, now))
}
export function firstDay(search: Search, now: number) {
  return (
    dateOptions(now).find((day) => slots({ ...search, day }, now).length) || dateOptions(now)[0]
  )
}
export function cancelCost(booking: Booking, now: number) {
  const left = (timestamp(booking.day, booking.hour) - now) / minuteMs
  return booking.status === 'confirmed'
    ? booking.price * (left > 120 ? 0 : left >= 30 ? 0.2 : 0.5)
    : 0
}
