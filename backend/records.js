// IDs survive deletions. The stored lower bound also covers removing the last row.
export function nextId(c, type) {
  return Math.max(c.nextIds?.[type] ?? 0, ...c[type].map((item) => item.id + 1))
}

export function areaDeletionBlock(c, id) {
  if (!c.areas.some((a) => a.id !== id && a.active))
    return 'Đây là khu vực duy nhất đang mở. Hãy thêm hoặc mở một khu vực khác trước khi xóa.'
  const spa = c.spas.find((s) => s.area === id)
  if (spa) return 'Hãy chuyển spa “' + spa.name + '” sang khu vực khác trước khi xóa.'
  const tech = c.staff.find((t) => t.areas.includes(id))
  if (tech)
    return 'Hãy bỏ chọn khu vực này trong hồ sơ kỹ thuật viên “' + tech.name + '” trước khi xóa.'
  return ''
}
