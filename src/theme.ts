export const titles = {
  cta: 'Đặt lịch ngay',
  location: 'Địa danh',
  install: 'Cài ứng dụng & thông báo',
  support: 'Nhắn tin với spa',
  choice: 'Chủ động chọn giờ',
  estimate: 'Giá dự kiến',
  cancel: 'Hủy miễn phí',
  team: 'Kỹ thuật viên nổi bật',
  spa: 'Spa gần bạn',
  offers: 'Ưu đãi hôm nay',
  repeat: 'Đặt lại nhanh',
  wallet: 'Thẻ thành viên',
  reviews: 'Khách hàng chia sẻ',
} as const
export const sections = [
  'team',
  'spa',
  'offers',
  'repeat',
  'wallet',
  'reviews',
  'location',
  'install',
  'support',
] as const
export const defaultTheme = {
  focusY: 50,
  featuredCount: 3,
  finderTitle: 'Chọn giờ hẹn',
  allTitle: 'Xem tất cả',
  ctaTitle: 'Đặt lịch ngay',
  locationTitle: '',
  installTitle: 'Cài ứng dụng & thông báo',
  supportTitle: 'Nhắn tin với spa',
  choiceTitle: 'Chủ động chọn giờ',
  estimateTitle: 'Giá dự kiến',
  cancelTitle: 'Hủy miễn phí',
  teamTitle: 'Kỹ thuật viên nổi bật',
  spaTitle: 'Spa gần bạn',
  offersTitle: 'Ưu đãi hôm nay',
  repeatTitle: 'Đặt lại nhanh',
  walletTitle: 'Thẻ thành viên',
  reviewsTitle: 'Khách hàng chia sẻ',
  teamVisible: true,
  spaVisible: true,
  offersVisible: true,
  repeatVisible: true,
  walletVisible: true,
  reviewsVisible: true,
  locationVisible: true,
  installVisible: true,
  supportVisible: true,

  primary: '#994832',
  background: '#fffaf1',
  logo: '',
  hero: '',
  focus: 50,
  headline: 'Chạm vào',
  emphasis: 'bình yên',
  intro: 'Đặt tại nhà hoặc đến spa',
  note: 'Chỉ trả cho chủ nền tảng sau buổi, kể cả tip.',
  servicesTitle: 'Dịch vụ nổi bật',
  font: 'serif',
  benefits: true,
}
export type Theme = typeof defaultTheme
export const textLimits = {
  finderTitle: 28,
  allTitle: 24,
  ctaTitle: 28,
  locationTitle: 50,
  installTitle: 50,
  supportTitle: 50,
  choiceTitle: 50,
  estimateTitle: 50,
  cancelTitle: 50,
  teamTitle: 50,
  spaTitle: 50,
  offersTitle: 50,
  repeatTitle: 50,
  walletTitle: 50,
  reviewsTitle: 50,
  headline: 44,
  emphasis: 44,
  intro: 76,
  note: 90,
  servicesTitle: 44,
}
export const hexColor = /^#[a-f0-9]{6}$/i
export const mediaKey = /^[a-f0-9-]{36}\.(jpg|png)$/

function rgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex)
    .map((n) => n / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}
function contrast(a: string, b: string) {
  const x = luminance(a) + 0.05,
    y = luminance(b) + 0.05
  return Math.max(x, y) / Math.min(x, y)
}
function mix(a: string, b: string, ratio: number) {
  const end = rgb(b)
  return (
    '#' +
    rgb(a)
      .map((v, i) =>
        Math.round(v + (end[i] - v) * ratio)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
function readable(color: string, background: string) {
  const target = luminance(background) > 0.179 ? '#000000' : '#ffffff'
  for (let step = 0; step < 10; step++) {
    const candidate = mix(color, target, step / 10)
    if (contrast(candidate, background) >= 4.5) return candidate
  }
  return target
}
export function themeVars(theme: Theme) {
  const main = hexColor.test(theme.primary) ? theme.primary : defaultTheme.primary
  const bg = hexColor.test(theme.background) ? theme.background : defaultTheme.background
  const ink = mix('#173821', main, 0.12)
  return {
    '--page': bg,
    '--page-ink': readable(ink, bg),
    '--page-link': readable(main, bg),
    '--default-logo': luminance(bg) < 0.32 ? 'brightness(0) invert(1)' : 'none',
    '--primary': main,
    '--on-primary': luminance(main) > 0.179 ? '#000000' : '#ffffff',
    '--green': readable(main, '#ffffff'),
    '--accent': readable(main, '#fffaf2'),
    '--dark': readable(ink, '#ffffff'),
    '--soft': mix(main, '#ffffff', 0.92),
    '--serif':
      theme.font === 'sans'
        ? "'Be Vietnam Pro', Arial, sans-serif"
        : "'Lora Variable', Georgia, serif",
    '--focus': theme.focus + '%',
    '--focus-y': theme.focusY + '%',
  }
}

// Prefer the bundled original over the previous low-resolution logo upload.
export function customLogo(key?: string) {
  return key === '0dd44b47-d021-455f-8553-4379c0b374b0.png' ? undefined : key
}
