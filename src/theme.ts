export const defaultTheme = {
  primary: '#1b5b49',
  background: '#fffefa',
  logo: '',
  hero: '',
  focus: 50,
  headline: 'Massage thư giãn',
  emphasis: 'theo cách của bạn',
  intro: 'Đặt tại nhà hoặc đến spa',
  note: 'Chỉ trả cho chủ nền tảng sau buổi, kể cả tip.',
  servicesTitle: 'Dịch vụ nổi bật',
  font: 'serif',
  benefits: true,
}
export type Theme = typeof defaultTheme
export const textLimits = { headline: 44, emphasis: 44, intro: 76, note: 90, servicesTitle: 44 }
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
  const ink = mix(main, '#101715', 0.5)
  return {
    '--page': bg,
    '--page-ink': readable(ink, bg),
    '--page-link': readable(main, bg),
    '--default-logo': luminance(bg) < 0.32 ? 'brightness(0) invert(1)' : 'none',
    '--primary': main,
    '--on-primary': luminance(main) > 0.179 ? '#000000' : '#ffffff',
    '--green': readable(main, '#ffffff'),
    '--dark': main === defaultTheme.primary ? '#143c33' : readable(ink, '#ffffff'),
    '--soft': mix(main, '#ffffff', 0.92),
    '--serif':
      theme.font === 'sans'
        ? "'Be Vietnam Pro', Arial, sans-serif"
        : "'Lora Variable', Georgia, serif",
    '--focus': theme.focus + '%',
  }
}

// Prefer the bundled original over the previous low-resolution logo upload.
export function customLogo(key?: string) {
  return key === '0dd44b47-d021-455f-8553-4379c0b374b0.png' ? undefined : key
}
export function classicHeadline(theme: Theme) {
  return (theme.headline === 'Hãy để chúng tôi' && theme.emphasis === 'chăm sóc bạn!') ||
    (theme.headline === 'Massage thư giãn' && theme.emphasis === 'theo cách của bạn')
}
