import { translations } from './translations'
import { dayLabel as vietnameseDay } from './booking'

export const languages = {
  vi: { flag: '🇻🇳', name: 'Tiếng Việt', short: 'VI' },
  en: { flag: '🇬🇧', name: 'English', short: 'EN' },
  ko: { flag: '🇰🇷', name: '한국어', short: 'KO' },
  'zh-CN': { flag: '🇨🇳', name: '简体中文', short: '中' },
}
type Language = keyof typeof languages
const columns = { en: 0, ko: 1, 'zh-CN': 2 } as const
const storageKey = 'tn-spa:language'
export let language: Language = 'vi'

export function chooseLanguage(value: string) {
  if (!Object.hasOwn(languages, value)) return
  language = value as Language
  document.documentElement.lang = language
  try {
    localStorage.setItem(storageKey, language)
  } catch { /* Keep using the chosen language for this visit. */ }
}

if (typeof document !== 'undefined') {
  try {
    chooseLanguage(localStorage.getItem(storageKey) || 'vi')
  } catch { /* Vietnamese is the default. */ }
}

// Translate only known display labels. Preserve whitespace in composed labels.
export function t(text?: string | null): string {
  if (!text || language === 'vi') return text || ''
  const key = text.trim().replace(/\s+/g, ' ')
  if (!Object.hasOwn(translations, key)) return text
  return text.replace(/\S[\s\S]*\S|\S/, translations[key][columns[language]])
}

export function dayLabel(day: string, today: string) {
  const [weekday, date] = vietnameseDay(day, today).split(', ')
  return t(weekday) + ', ' + date
}

export function cancellationTerms({ early, late, fee, lateFee }: {
  early: number; late: number; fee: number; lateFee: number
}) {
  switch (language) {
    case 'en':
      return `Confirmed bookings: free cancellation more than ${early} min before the appointment. Estimated fee: ${fee}% with ${late}–${early} min left, ${lateFee}% with less than ${late} min left.`
    case 'ko':
      return `확정된 예약은 예약 시간까지 ${early}분 초과 시 취소가 무료입니다. 예상 취소 수수료는 ${late}~${early}분 전 ${fee}%, ${late}분 미만 시 ${lateFee}%입니다.`
    case 'zh-CN':
      return `已确认的预约提前超过${early}分钟可免费取消。提前${late}至${early}分钟预计收取${fee}%，不足${late}分钟预计收取${lateFee}%。`
    default:
      return `Khi đã xác nhận, hủy trước hơn ${early} phút miễn phí, từ ${late} đến ${early} phút dự kiến ${fee}%, dưới ${late} phút dự kiến ${lateFee}%.`
  }
}
