import { check } from './auth.js'
import { mediaKey } from '../src/theme.ts'
// Seed the original menu only when no managed list exists. An empty list is intentional.
const steps = {
  10: ['Làm móng tay', 'Làm móng chân'],
  14: ['Gội dưỡng sinh vai gáy', 'Massage mặt', 'Đắp mặt nạ'],
  15: ['Gội dưỡng sinh vai gáy', 'Massage mặt', 'Đắp mặt nạ', 'Massage tay và chân'],
  16: [
    'Gội dưỡng sinh vai gáy',
    'Massage mặt',
    'Đắp mặt nạ',
    'Massage tay, chân và lưng',
    'Massage đá nóng',
    'Ngâm chân thảo dược',
  ],
  20: ['Massage vai gáy', 'Massage lưng'],
  24: ['Massage body trị liệu', 'Đắp thuốc'],
  35: ['Massage chân', 'Ngâm chân thảo dược'],
  36: ['Ngâm chân thảo dược', 'Massage chân', 'Massage đá nóng Thụy Điển'],
  37: [
    'Massage chân khi nằm úp',
    'Massage chân khi nằm ngửa',
    'Massage đá nóng Thụy Điển',
    'Đắp thuốc vùng bắp chân và làm ấm chân',
    'Ngâm chân thảo dược',
  ],
  38: ['Chà hồng gót chân', 'Massage chân bằng đá nóng Thụy Điển'],
  39: [
    'Đả huyệt body khô',
    'Massage lưng',
    'Massage cổ vai gáy',
    'Massage chân khi nằm úp',
    'Massage đá nóng Thụy Điển toàn thân',
    'Massage chân khi nằm ngửa',
    'Massage tay',
    'Đi cốc ngải phù dương chân',
    'Liệu pháp mộc ấn ma',
    'Ngâm chân thảo dược',
    'Tẩy tế bào chết chân và dưỡng gót chân',
  ],
  40: [
    'Massage lưng và eo',
    'Massage hai tay',
    'Massage hai chân khi nằm úp và nằm ngửa',
    'Massage cổ vai gáy khi nằm úp',
    'Cạo gió vùng cổ vai gáy',
    'Massage body bằng đá nóng Thụy Điển',
    'Massage chân ấn thư giãn',
    'Liệu pháp mộc ấn ma',
    'Chải lược vùng đầu',
    'Khai huyệt vùng trán và đầu',
    'Cạo ngọc cứu đôi vùng đầu',
    'Tẩy trang',
    'Rửa mặt',
    'Tẩy tế bào chết mặt',
    'Massage mặt',
    'Đắp mặt nạ',
    'Gội đầu hai lần bằng dầu gội thảo dược hoặc keratin phục hồi tóc',
    'Massage và ấn huyệt vùng đầu',
    'Đắp mặt thảo dược',
    'Xả dưỡng tóc phục hồi',
    'Xịt dưỡng tóc',
    'Xịt kích mọc tóc',
    'Sấy và tạo kiểu tóc',
    'Ngâm chân thảo dược',
  ],
}

export function withTreatments(c) {
  for (const s of c.services ?? [])
    if (s.steps === undefined && Object.hasOwn(steps, s.id))
      s.steps = steps[s.id].map((vi) => ({ vi }))
  return c
}
const locales = ['en', 'ko', 'zh-CN']
const limits = {
  name: 80,
  category: 60,
  description: 450,
  benefits: 600,
  audience: 600,
  notes: 600,
}
const object = (x) => x && typeof x === 'object' && !Array.isArray(x)
function valid(ok) {
  check(ok, 400, 'Kiểm tra nội dung, ảnh hoặc các bước liệu trình.')
}
function text(value, max) {
  valid(
    typeof value === 'string' && value.length <= max && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value),
  )
  return value.trim()
}
export function validateTreatment(s, old) {
  for (const key of [
    'steps',
    'gallery',
    'details',
    'notes',
    'benefits',
    'audience',
    'catalogPhoto',
  ]) {
    if (s[key] === undefined && old?.[key] !== undefined) s[key] = old[key]
  }
  if (s.steps !== undefined) {
    valid(Array.isArray(s.steps) && s.steps.length <= 50)
    s.steps = s.steps.map((step) => {
      valid(object(step))
      const row = { vi: text(step.vi, 240) }
      valid(row.vi)
      for (const lang of locales) if (step[lang] !== undefined) row[lang] = text(step[lang], 240)
      return row
    })
  } else if (!old) s.steps = []
  for (const key of ['category', 'benefits', 'audience', 'notes'])
    if (s[key] !== undefined) s[key] = text(s[key], limits[key])
  if (s.details !== undefined) {
    valid(object(s.details))
    const details = {}
    for (const lang of locales)
      if (s.details[lang] !== undefined) {
        const row = s.details[lang]
        valid(object(row))
        details[lang] = {}
        for (const [key, max] of Object.entries(limits))
          if (row[key] !== undefined) details[lang][key] = text(row[key], max)
      }
    s.details = details
  }
  if (s.gallery !== undefined)
    valid(
      Array.isArray(s.gallery) &&
        s.gallery.length <= 6 &&
        s.gallery.every(
          (k) => typeof k === 'string' && (mediaKey.test(k) || k.startsWith('data:image/')),
        ),
    )
  if (s.catalogPhoto !== undefined)
    valid(Number.isInteger(s.catalogPhoto) && s.catalogPhoto >= 5 && s.catalogPhoto <= 40)
  for (const key of ['estimatedDuration', 'featured'])
    if (s[key] !== undefined) valid(typeof s[key] === 'boolean')
}
