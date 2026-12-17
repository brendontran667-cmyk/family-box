import { check } from './auth.js'

export const parties = { tech: 'tech_amount', spa: 'spa_amount', platform: 'platform' }

export function outstanding(receipt, party) {
  if (receipt.settled_at || !receipt.holder || receipt.holder === party) return 0
  const paid = (receipt.transfers || [])
    .filter((t) => t.party === party)
    .reduce((sum, t) => sum + t.amount, 0)
  return receipt[parties[party]] - paid
}

export function transfer(receipt, body, now) {
  const { party, amount, reference } = body
  check(
    Object.hasOwn(parties, party) &&
      Number.isSafeInteger(amount) &&
      amount > 0 &&
      amount <= outstanding(receipt, party),
    400,
    'Kiểm tra bên nhận và số dư còn lại.',
  )
  check(
    typeof reference === 'string' && reference.trim().length >= 2 && reference.length <= 100,
    400,
    'Nhập mã chứng từ hoặc số biên nhận.',
  )
  const individual = party === 'tech' && receipt.centralized && receipt.splits?.length
  if (individual) {
    const part = allocations(receipt).find((x) => x.tech_id === body.techId)
    check(part && amount <= part.balance, 400, 'Kiểm tra người nhận và số còn phải trả cho KTV.')
  }
  const transfers = receipt.transfers || []
  check(!transfers.some((t) => t.reference === reference.trim()), 409, 'Chứng từ đã ghi nhận.')
  const next = {
    ...receipt,
    transfers: [
      ...transfers,
      {
        party,
        amount,
        reference: reference.trim(),
        at: now,
        ...(individual ? { techId: body.techId } : {}),
      },
    ],
  }
  if (Object.keys(parties).every((p) => outstanding(next, p) === 0)) next.settled_at = now
  return next
}

export const overdue = (r, now) =>
  Boolean(r.due && now > r.due && Object.keys(parties).some((p) => outstanding(r, p) > 0))
export const techKey = (r) => (r.tech_id == null ? 'name:' + r.tech : 'id:' + r.tech_id)

// A transfer to the team clears balances in assignment order, lead first.
export function allocations(r) {
  if (!r.splits?.length) return [r]
  const divide = (value, i) =>
    Math.floor(value / r.splits.length) + Number(i < value % r.splits.length)
  let paid = r.tech_amount - outstanding(r, 'tech')
  return r.splits.map((x, i) => {
    const total = x.commission + x.tip
    const received = r.centralized
      ? (r.transfers || [])
          .filter((t) => t.party === 'tech' && t.techId === x.techId)
          .reduce((s, t) => s + t.amount, 0)
      : paid
    const balance = r.settled_at ? 0 : Math.max(0, total - received)
    paid = Math.max(0, paid - total)
    const spa_amount = divide(r.spa_amount, i),
      platform = divide(r.platform, i)
    return {
      ...r,
      splits: [],
      allocated: true,
      prepaid:divide(r.prepaid??0,i),
      prepaidCost:divide(r.prepaidCost??0,i),
      tech: x.name,
      tech_id: x.techId,
      tip: x.tip,
      tech_amount: total,
      balance,
      spa_amount,
      platform,
      amount: x.commission + spa_amount + platform,
    }
  })
}
