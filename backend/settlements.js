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
  const transfers = receipt.transfers || []
  check(!transfers.some((t) => t.reference === reference.trim()), 409, 'Chứng từ đã ghi nhận.')
  const next = {
    ...receipt,
    transfers: [...transfers, { party, amount, reference: reference.trim(), at: now }],
  }
  if (Object.keys(parties).every((p) => outstanding(next, p) === 0)) next.settled_at = now
  return next
}
