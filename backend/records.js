// IDs survive deletions. The stored lower bound also covers removing the last row.
export function nextId(c, type) {
  return Math.max(c.nextIds?.[type] ?? 0, ...c[type].map((item) => item.id + 1))
}

export function serviceDeletionBlock(c, id) {
  if (!c.services.some((s) => s.id !== id && s.active))
    return 'Cần giữ ít nhất một dịch vụ đang mở. Hãy thêm hoặc mở dịch vụ khác trước khi xóa.'
  for (const type of ['spas', 'staff']) {
    const partner = c[type].find(
      (p) => !p.deleted && p.services.includes(id) && !p.services.some((s) => s !== id),
    )
    if (partner)
      return (
        'Hãy chọn thêm dịch vụ cho ' +
        (type === 'spas' ? 'spa' : 'kỹ thuật viên') +
        ' “' +
        partner.name +
        '” trước khi xóa.'
      )
  }
  return ''
}

export function areaDeletionBlock(c, id) {
  if (!c.areas.some((a) => a.id !== id && a.active))
    return 'Đây là khu vực duy nhất đang mở. Hãy thêm hoặc mở một khu vực khác trước khi xóa.'
  const spa = c.spas.find((s) => !s.deleted && s.area === id)
  if (spa) return 'Hãy chuyển spa “' + spa.name + '” sang khu vực khác trước khi xóa.'
  const tech = c.staff.find((t) => t.areas.includes(id))
  if (tech)
    return 'Hãy bỏ chọn khu vực này trong hồ sơ kỹ thuật viên “' + tech.name + '” trước khi xóa.'
  return ''
}
