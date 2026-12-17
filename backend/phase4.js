import { anyStage } from './group.js'
import { broadcast, deliver } from './push.js'
import { check, limit } from './auth.js'
import { settings } from './business.js'
import { availableTimes } from './matching.js'
import { timestamp } from '../src/booking.ts'

export async function move(env, id, customer, body, now) {
  const store = env.store
  const row = await store.get('bookings/' + id)
  const owner = customer === null
  check(
    row &&
      (owner || row.customer === customer) &&
      ['pending', 'confirmed'].includes(row.status) &&
      !row.paidAt && !row.redemption &&
      !anyStage(row, ['travel', 'arrived', 'started', 'finished']) &&
      row.start_at > now,
    409,
    'Lịch không còn có thể đổi.',
  )
  const size = row.detail?.groupSize ?? 1
  const team = row.status === 'confirmed' ? row.detail?.groupAssignments : row.detail?.groupTechs
  const tempKey = i => 'holds/' + id + (i ? '-move-' + i : '')
  const changes = Array.from({length: size}, (_, i) => [tempKey(i), null])
  const original = row.change?.expiresAt > now ? row.change : null
  if (owner)
    check(
      original && body.ref === original.ref && typeof body.approve === 'boolean',
      409,
      'Yêu cầu đã thay đổi.',
    )
  else {
    check(!original, 409, 'Đã có yêu cầu đổi giờ đang chờ duyệt.')
    await limit(env, 'move:' + customer, 8, 3600000, now)
  }
  const { day, hour } = owner ? original : body
  const next = { ...row, change: original, updated_at: now }
  if (owner && !body.approve) {
    next.change = null
    next.moveNotice = 'Yêu cầu đổi giờ bị từ chối. Lịch cũ vẫn giữ nguyên.'
  } else {
    if (owner)
      check(original.expiresAt > now, 409, 'Thời gian giữ giờ mới đã hết. Khách cần gửi lại yêu cầu.')
    check(
      typeof day === 'string' &&
        typeof hour === 'string' &&
        /^\d\d:\d\d$/.test(hour) &&
        (day !== row.day || hour !== row.hour),
      400,
      'Chọn ngày hoặc giờ khác.',
    )
    const c = await settings(env)
    if(row.detail?.series)c.days+=7*(row.detail.week-1)
    const b = { ...row, ...row.detail, day, hour, partySize: size }
    const start = timestamp(day, hour),
      end = start + row.duration * 60000
    const slots = await availableTimes(env, c, b, now, b.lat == null ? null : b, id)
    const tech = row.status === 'confirmed' ? b.techId : b.preferred
    const option = slots[0]?.options.find(
      (o) => (tech == null || o.techId === tech) && (b.spaId == null || o.spaId === b.spaId),
    )
    check(
      option,
      409,
      'Kỹ thuật viên hoặc phòng chưa trống giờ này. Vui lòng chọn giờ khác.',
    )
    const selected = size === 1 ? [option] : (team ?? []).map(m =>
      slots[0]?.options.find(o => o.techId === m.techId && o.spaId === option.spaId))
    check(selected.length === size && selected.every(Boolean) &&
      new Set(selected.map(o => o.techId)).size === size, 409, 'Không đủ KTV trống cho cả nhóm.')
    const mine = await store.query('bookings', 'customer', 'EQUAL', row.customer)
    check(
      !mine.some(
        (x) =>
          x.id !== id &&
          ['pending', 'confirmed'].includes(x.status) &&
          x.start_at < end &&
          x.end_at > start,
      ),
      409,
      'Trùng lịch hẹn của bạn.',
    )
    if (owner) {
      if (row.status === 'confirmed') {
        for (const member of selected.slice(1)) {
          const key = id + '-group-' + member.techId
          changes.push(['holds/' + key, {
            id: key, booking: id, groupMember: true, mode: b.mode,
            spaId: member.spaId, techId: member.techId, start_at: start, end_at: end,
            expires_at: end + Math.max(c.setup, c.travel) * 60000,
          }])
        }
      }
      Object.assign(next, {
        teamProgress: {},
        day,
        hour,
        start_at: start,
        end_at: end,
        change: null,
        remindedStart: null, reminderPending:null,
        progress: row.status === 'confirmed' && row.progress ? 'offered' : row.progress,
        progressTimes: {},
        moveNotice: 'Đã đổi giờ từ ' + row.hour + ' ngày ' + row.day + '.',
      })
    } else {
      const ref = crypto.randomUUID()
      const expiresAt = now + 15 * 60000
      next.change = { day, hour, ref, expiresAt }
      next.moveNotice = 'Đang chờ duyệt đổi giờ. Giờ mới được giữ trong 15 phút; lịch cũ vẫn giữ nguyên.'
      await store.save(
        ['bookings/' + id, next, true],
        ...selected.map((member, i) => [tempKey(i), {
          id: tempKey(i).slice(6), booking: id, mode: b.mode,
          spaId: member.spaId, techId: member.techId, start_at: start,
          end_at: end, expires_at: expiresAt,
        }]),
      )
      return { id, expiresAt }
    }
  }
  await store.save(['bookings/' + id, next, true], ...changes)
  return { id }
}

export function mailReady(env) {
  return !!(env.RESEND_API_KEY && env.RESEND_FROM)
}
export async function notify(env, row, event, eventId) {
  if (!mailReady(env)) return
  const guest = await env.store.get('customers/' + row.customer)
  const code = row.id.slice(0, 8).toUpperCase()
  const when = row.hour + ' ngày ' + row.day.split('-').reverse().join('/')
  const proposed =
    row.change && event === 'Yêu cầu đổi giờ'
      ? ' Đề nghị chuyển sang ' +
        row.change.hour +
        ' ngày ' +
        row.change.day +
        '. Giờ mới được giữ trong 15 phút; lịch cũ vẫn giữ đến khi duyệt.'
      : ''
  const title = event + ' · #' + code
  const deliveries = await Promise.allSettled(
    [guest?.email, env.OWNER_EMAIL].map(async (to, i) => {
      if (!to) throw Error()
      const url = i
        ? 'https://tn-spa-bmt-667.web.app/admin'
        : 'https://tn-spa-bmt-667.web.app/'
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + env.RESEND_API_KEY,
          'Idempotency-Key': eventId + '-' + i,
        },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          from: env.RESEND_FROM,
          to: [to],
          subject: title,
          text:
            title +
            '\nGiờ hẹn ' +
            when +
            ' (giờ Việt Nam).' +
            proposed +
            '\nXem chi tiết tại ' +
            url,
        }),
      })
      if (!res.ok) throw Error()
    }),
  )
  if (deliveries.some((d) => d.status === 'rejected')) throw Error('mail')
}

// Include an append-only admin record in the same atomic write as the mutation.
// Only notify after the commit succeeds. Delivery failure must not undo a booking.
export function reviewReminder(row) {
  return ({
    en: 'Payment recorded. How was your treatment? Rate your therapist in My bookings.',
    ko: '결제가 확인되었습니다. 내 예약에서 테라피스트를 평가해 주세요.',
    'zh-CN': '已收款，请在我的预约中评价技师。'
  })[row.detail?.reviewLocale] || 'Đã ghi thu. Hãy đánh giá kỹ thuật viên trong Lịch hẹn của tôi.'
}
export function observe(env, path, actor, now) {
  const store = env.store,
    save = store.save
  store.save = async (...writes) => {
    const row = writes.find(([key]) => key.startsWith('bookings/'))?.[1]
    const receipt = writes.find(([key]) => key.startsWith('receipts/'))?.[1]
    const config = writes.find(([key]) => key === 'system/business')?.[1]
    const event = path.endsWith('/extra')?'Khách đã thêm dịch vụ':config
      ? path.endsWith('/delete')
        ? 'Xóa hồ sơ'
        : 'Cập nhật cấu hình'
      : path.endsWith('/move')
        ? !actor
          ? 'Yêu cầu đổi giờ'
          : row?.moveNotice?.startsWith('Đã')
            ? 'Đã duyệt đổi giờ'
            : 'Từ chối đổi giờ, giữ lịch cũ'
        : path.endsWith('/collect')
          ? 'Đã thu tiền'
          : path.endsWith('/settle')
            ? (receipt?.settled_at?'Đã đối soát':'Ghi nhận chi trả một phần')
            : {
                pending: 'Đã nhận yêu cầu đặt lịch',
                confirmed: 'Đã xác nhận lịch',
                declined: 'Từ chối lịch',
                cancelled: 'Đã hủy lịch',
              }[row?.status]
    const id = crypto.randomUUID()
    const ref = row?.id || receipt?.booking || 'v' + config?.version
    if (actor) writes.push(['audit/' + id, { actor, at: now, event, ref }, false])
    await save(...writes)
    if (!row || !event || path.endsWith('/review') || path === '/link-legacy') return
    const mail = async () => {
      if (!mailReady(env)) return
      try {
        await notify(env, row, event, id)
      } catch {
        console.error('Không gửi đủ email lịch hẹn')
        await store
          .commit([
            [
              'audit/mail-' + id,
              { actor: 'Resend', at: now, event: 'Lỗi gửi email · ' + event, ref },
              false,
            ],
          ])
          .catch(() => {})
      }
    }
    await Promise.allSettled([path.endsWith('/collect') ? deliver(env,'u-'+row.customer,reviewReminder(row),{booking:row.id}) : broadcast(env,row,event,actor), mail()])
  }
}
