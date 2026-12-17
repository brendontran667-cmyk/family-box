import { services, defaultArea } from '../src/booking.ts'
import { check } from './auth.js'
import { nextId, areaDeletionBlock, serviceDeletionBlock } from './records.js'
import { defaultTheme, textLimits, hexColor } from '../src/theme.ts'
import {withTreatments,validateTreatment} from './treatments.js'
import { withImages } from './media.js'
import { serviceRuleDefaults } from '../src/service-rules.ts'
import { partnerChannel } from './push.js'

const center = { lat: 12.68449, lng: 108.05087 }
const defaults = {
  version: 0,
  brand: 'FamilyBox',
  theme: defaultTheme,
  city: 'Buôn Ma Thuột, Đắk Lắk',
  locationVersion: 1,
  phone: '',
  open: '08:00',
  close: '22:00',
  step: 120,
  days: 7,
  homeLead: 60,
  spaLead: 15,
  travel: 45,
  setup: 15,
  share: 70,
  returnFee: 5,
  early: 120,
  late: 30,
  fee: 20,
  lateFee: 50,
  accepting: true,
  areas: [{ name: defaultArea, id: 0, active: true, ...center, radius: 5 }],
  services: services.map((s, id) => ({
    ...s,
    id,
    active: true,
    photo: id,
    home: s.home.map((v) => v * 1000),
    spa: s.spa.map((v) => v * 1000),
  })),
  spas: [],
  staff: [],
}
export async function settings(env) {
  if (env.store) {
    const config = await env.store.get('system/business')
    check(config, 503, 'Chưa có dữ liệu kinh doanh.')
    return withServiceRules(withTreatments({ returnFee: 5, ...config, theme:{...defaultTheme,...config.theme} }))
  }
  const row = await env.DB.prepare('SELECT version,config FROM business WHERE id=1').first()
  if (!row) return withServiceRules(structuredClone(defaults))
  const c = { returnFee: 5, ...JSON.parse(row.config), version: row.version }
  withServiceRules(withTreatments(c))
  c.theme = { ...defaultTheme, ...c.theme }
  if (c.locationVersion) return c

  // The owner renamed the original zone. Keep its ID, radius and partner links.
  const area = c.areas.find((a) => a.active && a.name === defaultArea)
  if (!area || c.city !== 'TP.HCM') return c
  c.city = defaults.city
  c.locationVersion = defaults.locationVersion
  for (const a of c.areas) a.active = a.id === area.id
  const inheritedCenter = (p) => p.lat === 10.7758 && p.lng === 106.7009
  if (inheritedCenter(area)) Object.assign(area, center)
  for (const t of c.staff) {
    if (t.areas.length === 1 && t.areas[0] === area.id && inheritedCenter(t))
      Object.assign(t, { lat: area.lat, lng: area.lng })
  }
  // A simultaneous edit or upgrade wins. Reload it instead of overwriting it.
  const updated = await env.DB.prepare(
    'UPDATE business SET config=?, version=version+1 WHERE id=1 AND version=? RETURNING version',
  )
    .bind(JSON.stringify(c), row.version)
    .first()
  return updated ? { ...c, version: updated.version } : settings(env)
}
function withServiceRules(c) {
  for (const s of c.services ?? []) Object.assign(s, serviceRuleDefaults(s))
  return c
}
export function publicConfig(c) {
  // Older public clients use array indices as IDs. Never expose a deleted name
  // or shift a remaining service into a previously booked slot.
  const catalog = []
  for (const s of c.services) {
    s.homeAvailable = s.homeAvailable !== false
    s.spaAvailable = s.spaAvailable !== false
    valid(!s.active || s.homeAvailable || s.spaAvailable, 'Mỗi dịch vụ đang mở cần áp dụng tại nhà, tại spa hoặc cả hai.')
    while (catalog.length < s.id) catalog.push({ id: catalog.length, active: false })
    catalog.push(s.active ? s : { id: s.id, active: false })
  }
  const areas = c.areas.filter((a) => a.active)
  const activeAreas = new Set(areas.map((a) => a.id))
  const {
    version,
    brand,
    city,
    phone,
    open,
    close,
    step,
    days,
    homeLead,
    spaLead,
    early,
    late,
    fee,
    lateFee,
    accepting,
  } = c
  return {
    version,
    brand,
    theme: c.theme,
    city,
    phone,
    open,
    close,
    step,
    days,
    homeLead,
    spaLead,
    early,
    late,
    fee,
    lateFee,
    accepting,
    areas,
    services: catalog,
    managedSpas: c.spas.length > 0,
    managedStaff: c.staff.length > 0,
    spas: c.spas
      .filter((s) => s.active && activeAreas.has(s.area))
      .map(({ id, name, address, area, services, open, close, prices, image, rooms, phone,logo,gallery,lat,lng,accepting,profiles }) => ({
        phone,logo,gallery,lat,lng,accepting,
        id,
        image,
        rooms,
        staffed: c.staff.some(t => t.active && !profiles?.some(p=>p.id===t.id&&p.removed) && t.areas.includes(area) && t.spas.includes(id) && t.services.some(n => services.includes(n))),
        name,
        address,
        area,
        services,
        open,
        close,
        prices,
      })),
  }
}
export function field(input, min, max, label) {
  const value = typeof input === 'string' ? input.normalize('NFC').trim().replace(/\s+/g, ' ') : ''
  check(
    value.length >= min && value.length <= max && !/[\u0000-\u001f]/.test(value),
    400,
    'Kiểm tra ' + label + '.',
  )
  return value
}
const valid = (ok, message = 'Dữ liệu cấu hình chưa hợp lệ.') => check(ok, 400, message)
export const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const clock = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
const num = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
function windowOK(s) {
  valid(
    clock(s.open) && clock(s.close) && s.close > s.open,
    'Giờ kết thúc phải sau giờ bắt đầu trong ngày.',
  )
}
function calendar(s) {
  windowOK(s)
  valid(
    Array.isArray(s.week) && s.week.length && s.week.every((n) => num(n, 0, 6)),
    'Chọn ngày làm việc.',
  )
  valid(
    Array.isArray(s.off) &&
      s.off.length <= 366 &&
      s.off.every((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)),
    'Kiểm tra ngày nghỉ.',
  )
}
function coords(x) {
  valid(
    Number.isFinite(x.lat) &&
      Number.isFinite(x.lng) &&
      Math.abs(x.lat) <= 85 &&
      Math.abs(x.lng) <= 180,
    'Cần tọa độ hợp lệ.',
  )
}
function refs(x, ids) {
  valid(
    Array.isArray(x) && x.length && x.every((k) => ids.has(k)),
    'Kiểm tra dịch vụ hoặc khu vực phụ trách.',
  )
}
function validateAppearance(c, old) {
  valid(c && typeof c === 'object')
  const theme = { ...defaultTheme, ...(c.theme ?? old.theme) }
  for (const [key, max] of Object.entries(textLimits))
    theme[key] = field(
      theme[key],
      (key==='headline'||(key.endsWith('Title')&&key!=='locationTitle')) ? 1 : 0,
      max,
      'nội dung trang chủ',
    )
  for (const key of ['primary', 'background'])
    valid(
      typeof theme[key] === 'string' && hexColor.test(theme[key]),
      'Mã màu cần có dạng #1B5B49.',
    )
  valid(
    ['serif', 'sans'].includes(theme.font) &&
      Object.keys(defaultTheme).filter(k=>k.endsWith('Visible')).every(k=>typeof theme[k]==='boolean') && typeof theme.benefits === 'boolean' &&
      num(theme.focus, 0, 100)&&num(theme.focusY,0,100)&&num(theme.featuredCount,1,12),
    'Kiểm tra thiết lập giao diện.',
  )
  c.theme = Object.fromEntries(Object.keys(defaultTheme).map((k) => [k, theme[k]]))
  c.brand = field(c.brand,1,60,'tên thương hiệu')
}
function validateService(s,old) {
    validateTreatment(s,old)
    Object.assign(s, serviceRuleDefaults(s))
    valid(typeof s.homeAddon === 'boolean' && typeof s.homeBody === 'boolean' && !(s.homeAddon && s.homeBody),
      'Dịch vụ không thể vừa là massage body vừa là dịch vụ đi kèm.')
    s.description = field(s.description, 0, 450, 'mô tả')
    valid(
      num(s.photo, 0, 3) &&
        Array.isArray(s.minutes) &&
        s.minutes.length > 0 &&
        s.minutes.length <= 20,
    )
    valid(
      s.minutes.every((n, i) => num(n, 10, 480) && (!i || n > s.minutes[i - 1])),
      'Thời lượng từ 10 đến 480 phút, theo thứ tự tăng dần.',
    )
    for (const mode of ['home', 'spa'])
      valid(
        Array.isArray(s[mode]) &&
          s[mode].length === s.minutes.length &&
          s[mode].every((n) => num(n, 1000, 100000000) ||
            (n === 0 && (!s.active || s[mode + 'Available'] === false))),
        'Giá mỗi gói phải từ 1.000đ đến 100.000.000đ.',
      )
  }

// Save only the requested item. Do not re-normalize other services or unrelated settings.
function editService(old,item){
  valid(item && Number.isInteger(item.id) && typeof item.active==='boolean')
  const c=structuredClone(old)
  const index=c.services.findIndex(s=>s.id===item.id)
  const prior=c.services[index]
  if(!prior)valid(c.services.length<500&&item.id===nextId(c,'services'),'Mã dịch vụ không hợp lệ.')
  item.name=field(item.name,1,80,'tên dịch vụ')
  valid(!c.services.some(s=>s.id!==item.id&&s.name.toLowerCase()===item.name.toLowerCase()),'Tên dịch vụ đã tồn tại.')
  valid(item.homeAvailable!==false||item.spaAvailable!==false||!item.active,'Chọn hình thức phục vụ.')
  validateService(item,prior)
  if(prior)c.services[index]=item
  else c.services.push(item)
  valid(c.services.some(s=>s.active),'Cần ít nhất một dịch vụ đang mở.')
  for(const spa of c.spas)if(spa.prices)
    spa.prices=spa.prices.filter(p=>p.service!==item.id||item.minutes.includes(p.duration))
  return c
}
function validate(c, old) {
  validateAppearance(c,old)
  c.city=field(c.city,1,60,'city')
  c.phone = field(c.phone, 0, 24, 'điện thoại')
  windowOK(c)
  valid(
    num(c.step, 10, 240) && num(c.days, 1, 31) && typeof c.accepting === 'boolean',
    'Kiểm tra bước giờ và số ngày mở lịch.',
  )
  for (const k of ['homeLead', 'spaLead', 'travel', 'setup', 'early', 'late'])
    valid(num(c[k], 0, 1440), 'Số phút phải từ 0 đến 1.440.')
  valid(
    c.early > c.late && [c.share, c.fee, c.lateFee].every((v) => num(v, 0, 100)),
    'Kiểm tra mốc hủy và các tỷ lệ phần trăm.',
  )
  for (const key of ['areas', 'services', 'spas', 'staff']) {
    const list = c[key]
    valid(
      Array.isArray(list) && list.length >= old[key].length && list.length <= 500,
      'Danh sách không hợp lệ. Hãy tải lại trang và dùng nút Xóa cho từng hồ sơ.',
    )
    const names = new Set()
    const firstNew = nextId(old, key)
    for (const [index, v] of list.entries()) {
      const id = old[key][index]?.id ?? firstNew + index - old[key].length
      valid(v && v.id === id && typeof v.active === 'boolean')
      if (key === 'spas') {
        if (old.spas[index]?.deleted) list[index] = structuredClone(old.spas[index])
        else delete v.deleted
      }
      if (list[index].deleted) continue
      v.name = field(v.name, 1, 80, 'tên')
      const lower = v.name.toLowerCase()
      valid(!names.has(lower), 'Tên bị trùng. Dùng tên phân biệt cho từng mục.')
      names.add(lower)
    }
  }
  valid(
    c.areas.some((x) => x.active) && c.services.some((x) => x.active),
    'Cần ít nhất một dịch vụ và một khu vực đang mở.',
  )
  for (const a of c.areas) {
    coords(a)
    valid(!(a.lat === 1 && a.lng === 1), 'Hãy nhập tọa độ thực của khu vực.')
    valid(num(a.radius, 1, 500), 'Bán kính từ 1 đến 500 km.')
  }
  for (const s of c.services) validateService(s,old.services.find(x=>x.id===s.id))
  const serviceIds = new Set(c.services.map((s) => s.id))
  const areaIds = new Set(c.areas.map((a) => a.id))
  for (const s of [...c.spas.filter(x=>!x.deleted), ...c.staff]) {
    calendar(s)
    refs(s.services, serviceIds)
    s.phone = field(s.phone, 0, 24, 'số điện thoại')
  }
  for (const s of c.spas) {
    if (s.deleted) continue
    s.prices ??= []
    valid(Array.isArray(s.prices) && s.prices.length <= 300, 'Kiểm tra bảng giá spa.')
    const seen = new Set()
    s.prices = s.prices.filter(
      (p) =>
        s.services.includes(p.service) &&
        c.services.find((v) => v.id === p.service)?.minutes.includes(p.duration),
    )
    for (const p of s.prices) {
      const key = p.service + '-' + p.duration
      valid(
        !seen.has(key) && num(p.price, 1000, 100000000),
        'Gói giá riêng bị trùng hoặc số tiền không hợp lệ.',
      )
      seen.add(key)
    }
    if (s.returnTrialStart) {
      const start = Date.parse(s.returnTrialStart + 'T00:00:00Z')
      valid(Number.isFinite(start) && new Date(start).toISOString().slice(0, 10) === s.returnTrialStart,
        'Ngày bắt đầu thử phí đặt lại không hợp lệ.')
    }
    s.address = field(s.address, 6, 160, 'địa chỉ tiệm')
    valid(
      areaIds.has(s.area) && num(s.rooms, 1, 100) && num(s.share, 0, 100),
      'Kiểm tra khu vực, số phòng và tỷ lệ của spa.',
    )
  }
  const emails = new Set()
  for (const t of c.staff) {
    t.loginEmail = field(t.loginEmail ?? '', 0, 254, 'email KTV').toLowerCase()
    valid(
      !t.loginEmail ||
        (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t.loginEmail) && !emails.has(t.loginEmail)),
      'Email KTV không hợp lệ hoặc đã dùng cho người khác.',
    )
    if (t.loginEmail) emails.add(t.loginEmail)
    t.paused = t.paused === true
    coords(t)
    refs(t.areas, areaIds)
    valid(
      num(t.years, 0, 65) &&
        (t.share === null || num(t.share, 0, 100)) &&
        typeof t.home === 'boolean',
    )
    valid(
      Array.isArray(t.spas) &&
        t.spas.every((n) => num(n, 0, c.spas.length - 1)) &&
        (t.home || t.spas.length),
      'Chọn nhận tại nhà hoặc ít nhất một tiệm.',
    )
    t.bio = field(t.bio, 0, 300, 'giới thiệu')
    valid(Array.isArray(t.shifts) && t.shifts.length <= 100, 'Kiểm tra ca bổ sung.')
    for (const shift of t.shifts) {
      windowOK(shift)
      valid(
        typeof shift.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(shift.day),
        'Kiểm tra ngày đổi ca.',
      )
    }
    for (const spa of t.spas)
      valid(
        (t.share ?? c.share) + c.spas[spa].share <= 100,
        'Tổng tỷ lệ của ' + t.name + ' và ' + c.spas[spa].name + ' vượt 100%.',
      )
  }
  valid(
    c.spas.every((s) => s.share + c.share <= 100),
    'Tỷ lệ mặc định và tỷ lệ spa vượt 100%.',
  )
}
export async function saveSettings(env, c) {
  const old = await settings(env)
  check(c.version === old.version, 409, 'Cấu hình đã thay đổi. Hãy tải lại trang.')
  const versions=old.appearanceHistory??[]
  if(c.serviceOnly===true){
    c=editService(old,c.item)
  }else if(c.appearanceOnly===true){
    const restored=versions.find(v=>v.version===c.restoreVersion)
    if(c.restoreVersion!=null)check(restored,409,'Phiên bản đã hết hạn.')
    if(restored)c={...c,brand:restored.brand,theme:restored.theme}
    // Limit appearance edits to branding, independent of unrelated legacy business records.
    c={...structuredClone(old),brand:c.brand,theme:c.theme}
    validateAppearance(c,old)
    for(const key of ['logo','hero']){
      const value=c.theme[key]
      valid(typeof value==='string'&&(!value||restored||value===old.theme?.[key]||value.startsWith('data:image/')),'Ảnh giao diện không hợp lệ.')
    }
  }else{
  c.locationVersion = defaults.locationVersion
  c.nextIds = old.nextIds
  if (c.returnFee === undefined) c.returnFee = old.returnFee ?? 5
  valid(num(c.returnFee, 0, 50), 'Phí đặt lại phải từ 0 đến 50%.')
  validate(c, old)
  }
  c.appearanceHistory=versions
  if(c.brand!==old.brand||JSON.stringify(c.theme)!==JSON.stringify(old.theme))
    c.appearanceHistory=[{version:old.version,at:Date.now(),brand:old.brand,theme:old.theme},...versions].slice(0,8)
  if (env.store) return withImages(env, c, old)
  return withImages(env, c, old, async (json) => {
    const row = await env.DB.prepare(
      `INSERT INTO business(id,version,config) VALUES(1,1,?)
 ON CONFLICT(id) DO UPDATE SET version=business.version+1,config=excluded.config WHERE business.version=? RETURNING version`,
    )
      .bind(json, old.version)
      .first()
    check(row, 409, 'Có thay đổi từ cửa sổ khác. Hãy tải lại trang.')
    return { ...c, version: row.version }
  })
}

export async function deleteRecord(env, { type, id, version }, now) {
  valid(['staff', 'areas', 'services', 'spas'].includes(type) && Number.isSafeInteger(id) && id >= 0)
  const c = await settings(env)
  const stale = 'Cấu hình đã thay đổi. Hãy tải lại trang.'
  check(version === c.version, 409, stale)
  const item = c[type].find((entry) => entry.id === id)
  check(item && !item.deleted, 404, 'Không tìm thấy hồ sơ. Hãy tải lại trang.')
  if (type === 'spas') {
    const linkedMessage = 'Còn lịch chờ duyệt hoặc chưa kết thúc tại spa. Hãy xử lý lịch trước khi xóa.'
    if (env.store) {
      const upcoming = await env.store.query('bookings', 'end_at', 'GREATER_THAN', now)
      check(!upcoming.some(b => b.mode === 'spa' && b.detail?.spaId === id &&
        (b.status === 'confirmed' || (b.status === 'pending' && b.start_at > now))), 409, linkedMessage)
    }
    const single = c.staff.find(t => t.spas.includes(id) && !t.home && t.spas.length === 1)
    check(!single, 409, 'Hãy phân công nơi làm khác hoặc tại nhà cho KTV ' + (single?.name || '') + ' trước khi xóa.')
    const access = await env.store?.snapshot('system/access')
    const removed = (access?.data.users ?? []).filter(r => r.role === 'partner' && r.spaId === id)
    for (const t of c.staff) t.spas = t.spas.filter(x => x !== id)
    // Keep the ID slot because existing bookings and staff references use stable numeric IDs.
    Object.assign(item, { active: false, accepting: false, deleted: true })
    c.version++
    if (!env.store) return withImages(env, c, { ...c, spas: [...c.spas] }, async (json) => {
      const row = await env.DB.prepare(`UPDATE business SET config=?,version=version+1 WHERE id=1 AND version=?
        AND NOT EXISTS (SELECT 1 FROM bookings WHERE mode='spa' AND json_extract(detail,'$.spaId')=?
          AND ((status='pending' AND start_at>?) OR (status='confirmed' AND end_at>?))) RETURNING version`)
        .bind(json, version, id, now, now).first()
      check(row, 409, linkedMessage)
      return { ...c, version: row.version }
    })
    const changes = removed.map(r => ['pushDevices/' + partnerChannel(r), null])
    if (removed.length) changes.push(['system/access', {
      ...access.data, users: access.data.users.filter(r => !removed.includes(r)),
    }, access.time])
    changes.push(['audit/' + crypto.randomUUID(), {
      at: now, actor: env.OWNER_EMAIL || 'Quản trị', ref: 'Spa-' + id, event: 'Xóa spa · ' + item.name,
    }, false])
    await env.store.save(['system/business', c], ...changes)
    return c
  }
  const isArea = type === 'areas'
  const isService = type === 'services'
  if (isService) {
    if(env.store){
      const plans=await env.store.query('plans','service','EQUAL',id)
      const passes=await env.store.query('passes','service','EQUAL',id)
      check(!plans.some(p=>p.active)&&!passes.some(p=>p.balance>0&&(p.hold||!p.until||p.until>now)),409,'Còn gói đang bán hoặc khách còn lượt sử dụng dịch vụ này.')
    }
    const block = serviceDeletionBlock(c, id)
    check(!block, 409, block)
    for (const p of [...c.spas, ...c.staff]) p.services = p.services.filter((n) => n !== id)
    for (const spa of c.spas) spa.prices = (spa.prices ?? []).filter((p) => p.service !== id)
  }
  if (isArea) {
    const block = areaDeletionBlock(c, id)
    check(!block, 409, block)
  }
  const old = { ...c }
  c.nextIds = { ...c.nextIds, [type]: nextId(c, type) }
  c[type] = c[type].filter((entry) => entry.id !== id)

  // The version and booking checks must be part of this same write. A booking
  // can arrive or be confirmed after the owner opens the confirmation dialog.
  if (env.store) {
    const upcoming = await env.store.query('bookings', 'end_at', 'GREATER_THAN', now)
    const linked = upcoming.some((b) => {
      const d = b.detail ?? {}
      if (b.status !== 'confirmed' && !(b.status === 'pending' && b.start_at > now)) return false
      if (isService) return b.service === id || d.extras?.some(x=>x.service===id)
      if (isArea) return d.areaId == null ? b.area === item.name : d.areaId === id
      if (b.status === 'pending') return d.preferred === id || d.groupTechs?.some(x => x.techId === id)
      if (d.groupAssignments?.some(x => x.techId === id)) return true
      return d.techId == null
        ? b.technician_key === item.name.toLowerCase() || b.technician === item.name
        : d.techId === id
    })
    check(
      !linked,
      409,
      'Còn lịch chờ duyệt hoặc lịch đã xác nhận chưa kết thúc. Hãy kiểm tra mục Điều phối lịch hẹn trước khi xóa.',
    )
    return withImages(env, c, old)
  }
  const linked = isService
    ? 'service=?'
    : isArea
      ? `json_extract(detail,'$.areaId')=? OR (json_extract(detail,'$.areaId') IS NULL AND area=?)`
      : `(CASE WHEN status='pending' THEN json_extract(detail,'$.preferred')
             ELSE json_extract(detail,'$.techId') END)=?
       OR (status='confirmed' AND json_extract(detail,'$.techId') IS NULL
           AND (technician_key=? OR technician=?))`
  const params = isService
    ? [id]
    : isArea
      ? [id, item.name]
      : [id, item.name.toLowerCase(), item.name]
  return withImages(env, c, old, async (json) => {
    const row = await env.DB.prepare(
      `INSERT INTO business(id,version,config) SELECT 1,?+1,?
     WHERE COALESCE((SELECT version FROM business WHERE id=1),0)=?
     AND NOT EXISTS (
       SELECT 1 FROM bookings WHERE ((status='pending' AND start_at>?) OR (status='confirmed' AND end_at>?))
       AND (${linked})
     ) ON CONFLICT(id) DO UPDATE SET config=excluded.config, version=excluded.version RETURNING version`,
    )
      .bind(version, json, version, now, now, ...params)
      .first()
    if (!row) {
      check((await settings(env)).version === version, 409, stale)
      check(
        false,
        409,
        'Còn lịch chờ duyệt hoặc lịch đã xác nhận chưa kết thúc. Hãy kiểm tra mục Điều phối lịch hẹn trước khi xóa.',
      )
    }
    return { ...c, version: row.version }
  })
}
