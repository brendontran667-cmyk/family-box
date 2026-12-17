export const share = (total, count, index) =>
  Math.floor(total / count) + Number(index < total % count)
export function allocation(price, rate, spaRate, returnFee) {
  const tech = Math.round((price * (returnFee == null ? rate : 50)) / 100)
  const spa =
    returnFee == null
      ? Math.min(price - tech, Math.round((price * spaRate) / 100))
      : price - tech - Math.round((price * returnFee) / 100)
  return { tech, spa, platform: price - tech - spa }
}
export function coverage(c, area, service) {
  return c.staff.filter(
    (t) =>
      t.active &&
      !t.paused &&
      t.areas.includes(area.id) &&
      (service == null || t.services.includes(service)),
  )
}
export function km(a, b) {
  const rad = (x) => (x * Math.PI) / 180
  const h =
    Math.sin(rad(a.lat - b.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(a.lng - b.lng) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}
