import type { Theme } from './theme'
import { primaryAllowed } from './service-rules.ts'
export type Mode = 'home' | 'spa'
export const modes = { home: 'Tại nhà', spa: 'Tại spa' }
export const defaultArea = 'TP. Buôn Ma Thuột'
export let areas: string[] = [defaultArea]
export type Area = (typeof areas)[number]

export function locationLabel(area: string, city?: string) {
  if (!city) return area
  const name = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/^(tp\.?|thành phố)\s+/, '')
  const zone = name(area)
  const place = name(city)
  if (zone === place || place.startsWith(zone + ',')) return city
  if (zone.endsWith(', ' + place)) return area
  return area + ', ' + city
}
export type ServiceLanguage='en'|'ko'|'zh-CN'
export type TreatmentStep={vi:string}&Partial<Record<ServiceLanguage,string>>
export type Service = {
  details?:Partial<Record<ServiceLanguage,Partial<Record<'name'|'category'|'description'|'benefits'|'audience'|'notes',string>>>>
  steps?:TreatmentStep[]
  gallery?:string[]
  benefits?:string
  audience?:string
  notes?:string
  catalogPhoto?:number
  category?: string
  featured?: boolean
  estimatedDuration?: boolean
  unit?: string
  name: string
  description: string
  minutes: number[]
  home: number[]
  spa: number[]
  homeAvailable?: boolean
  homeAddon?: boolean
  homeBody?: boolean
  spaAvailable?: boolean
  active?: boolean
  photo?: number
  image?: string
}
type Zone = { id: number; name: string; lat: number; lng: number; radius: number }
type Policy = { early: number; late: number; fee: number; lateFee: number }
type Spa = {
  phone?:string; logo?:string; gallery?:string[]; lat?:number; lng?:number; accepting?:boolean
  image?: string
  prices?: { service: number; duration: number; price: number }[]
  id: number
  name: string
  address: string
  area: number
  services: number[]
  rooms?: number
  staffed?: boolean
  open: string
  close: string
}
export type Catalog = Policy & {
  bookingExtras?: boolean
  firebase?: import('firebase/app').FirebaseOptions
  theme: Theme
  version: number
  areas: Zone[]
  services: Service[]
  spas: Spa[]
  city: string
  brand: string
  phone: string
  days: number
  homeLead: number
  spaLead: number
  open: string
  close: string
  step: number
  managedStaff: boolean
  managedSpas: boolean
  accepting: boolean
}
export let catalog: Catalog
export let services: Service[] = [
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
export const serviceAvailable = (service: Service | undefined, mode: Mode) =>
  !!service && service.active !== false && (mode === 'home' ? service.homeAvailable : service.spaAvailable) !== false
export const primaryAvailable = (service: Service | undefined, mode: Mode) =>
  serviceAvailable(service, mode) && primaryAllowed(service, mode)
export function price(id: number, mode: Mode, duration: number, spaId?: number, partySize = 1) {
  const units = services[id]?.unit === 'cặp' ? 1 : partySize
  if (mode === 'spa' && spaId != null) {
    const offer = catalog?.spas
      .find((s) => s.id === spaId)
      ?.prices?.find((p) => p.service === id && p.duration === duration)
    if (offer) return offer.price * units
  }
  const service = services[id]
  return service[mode][service.minutes.indexOf(duration)] * (catalog ? 1 : 1000) * units
}
export const money = (value: number) => value.toLocaleString('vi-VN') + 'đ'

const dayMs = 86400000
const minuteMs = 60000
export function dateOptions(now: number, days = catalog?.days ?? 7) {
  return Array.from({ length: days }, (_, index) =>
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
export let hours = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00']
export function displayServices(locale:string){
  services=catalog.services.map(s=>{
    const detail=locale==='vi'?undefined:s.details?.[locale as ServiceLanguage]
    if(!detail)return s
    return {...s,name:detail.name||s.name,category:detail.category||s.category,description:detail.description||s.description}
  })
}
export function install(data: Catalog) {
  catalog = data
  services = data.services
  areas = data.areas.map((a) => a.name)
  const mins = (s: string) => +s.slice(0, 2) * 60 + Number(s.slice(3))
  hours = []
  for (let m = mins(data.open); m < mins(data.close); m += data.step)
    hours.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'))
}
export const timestamp = (day: string, hour: string) => Date.parse(day + 'T' + hour + ':00+07:00')

export type Search = {
  mode: Mode
  spaId?: number
  techId?: number
  techName?: string
  preferredId?: number
  preferredName?: string
  partySize?: number
  area: Area
  service: number
  duration: number
  day: string
  hour: string
}
export type Point = { lat: number; lng: number }
export type Booking = Search & {
  redemption?:{id:string,name:string,amount:number}
  extras?:{service:number,duration:number}[]
  series?:string
  week?:number
  primaryDuration?:number
  payout?:{bank:string;account:string;recipient:string}
  startCodes?: {techId:number;name:string;code:string;expires:number}[]
  created_at?: number
  progress?: string
  expiredAt?: number
  change?: { day: string; hour: string; expiresAt?: number }
  moveNotice?: string
  id: string
  price: number
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled'
  label?: string
  photo?: number
  policy?: Policy
  city?: string
  paidAt?: number
  remindDay?: string
  stars?: number
  partnerReplies?: {techId:number|null;text:string}[]
  reviewedTechs?: { techId:number|null; stars:number }[]
  basePrice?: number
  promoCode?: string
  promoDiscount?: number
  pointsUsed?: number
  pointsDiscount?: number
  pointsEarned?: number
  groupId?: string
  groupSize?: number
  groupIndex?: number
  groupTotal?: number
  groupAssignments?: { stage?: string; techId: number | null; name: string | null; image: string | null; spaId: number | null }[]
  suggested?: string
  requestedVenue?: string
  technician: string | null
  venue: string | null
  address: string | null
}
export function validPoint(lat: number, lng: number, area: string) {
  const a = catalog.areas.find((x) => x.name === area)!
  const rad = (x: number) => (Math.PI * x) / 180
  return (
    12742 *
      Math.asin(
        Math.sqrt(
          Math.sin(rad(lat - a.lat) / 2) ** 2 +
            Math.cos(rad(lat)) * Math.cos(rad(a.lat)) * Math.sin(rad(lng - a.lng) / 2) ** 2,
        ),
      ) <=
    a.radius
  )
}
export function available(search: Search, now: number) {
  const { mode, area, service, duration, day, hour } = search
  if (
    catalog?.accepting === false ||
    services[service]?.active === false ||
    !primaryAvailable(services[service], mode) ||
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
    start >=
      now + (mode === 'home' ? (catalog?.homeLead ?? 60) : (catalog?.spaLead ?? 15)) * minuteMs &&
    start + duration * minuteMs <= timestamp(day, catalog?.close ?? '22:00')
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
  const p = booking.policy ?? { early: 120, late: 30, fee: 20, lateFee: 50 }
  return booking.status === 'confirmed'
    ? Math.round((booking.price * (left > p.early ? 0 : left >= p.late ? p.fee : p.lateFee)) / 100)
    : 0
}
