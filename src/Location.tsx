import { useEffect, useRef, useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { catalog, validPoint, type Area, type Point } from './booking'
export default function Location({
  area,
  point,
  change,
}: {
  area: Area
  point: Point | null
  change: (p: Point | null) => void
}) {
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const zone = catalog.areas.find((x) => x.name === area)!
  useEffect(() => {
    const m = L.map(element.current!, {
      scrollWheelZoom: false,
      attributionControl: false,
    }).setView([zone.lat, zone.lng], 14)
    map.current = m
    L.circle([zone.lat, zone.lng], {
      radius: zone.radius * 1000,
      color: '#226349',
      weight: 2,
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(m)
    L.control.attribution({ prefix: false }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    })
      .on('tileerror', () => setFailed(true))
      .addTo(m)
    m.on('click', (event: L.LeafletMouseEvent) => put(event.latlng))
    const size = new ResizeObserver(() => m.invalidateSize())
    size.observe(element.current!)
    return () => {
      size.disconnect()
      m.remove()
      map.current = null
    }
  }, [zone])
  useEffect(() => {
    if (!point || !map.current) return
    const marker = L.marker(point, {
      draggable: true,
      title: 'Ghim địa chỉ',
      icon: L.divIcon({ className: 'location-marker', iconSize: [28, 28], iconAnchor: [14, 28] }),
    }).addTo(map.current)
    marker.on('dragend', () => {
      if (!put(marker.getLatLng())) marker.setLatLng(point)
    })
    map.current.panTo(point)
    return () => {
      marker.remove()
    }
  }, [point])
  function put({ lat, lng }: Point) {
    if (!validPoint(lat, lng, area)) {
      setNotice(
        'Vị trí này ngoài bán kính phục vụ ' + zone.radius + ' km. Hãy kiểm tra lại địa chỉ.',
      )
      return false
    }
    setNotice('')
    change({ lat: +lat.toFixed(5), lng: +lng.toFixed(5) })
    return true
  }
  function locate() {
    if (!navigator.geolocation)
      return setNotice('Thiết bị không hỗ trợ định vị. Hãy chạm vào bản đồ để ghim.')
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false)
        const p = { lat: coords.latitude, lng: coords.longitude }
        if (put(p)) map.current?.setView(p, 17)
      },
      () => {
        setBusy(false)
        setNotice('Không lấy được vị trí. Bạn có thể chạm vào bản đồ hoặc chỉ nhập địa chỉ.')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }
  return (
    <div className="location">
      <div className="map-title">
        <b>Ghim vị trí</b>
        <button type="button" className="link" onClick={locate} disabled={busy}>
          <LocateFixed />
          {busy ? 'Đang tìm…' : 'Vị trí của tôi'}
        </button>
      </div>
      <small>
        Phục vụ trong bán kính {zone.radius} km tại {area}. Thu nhỏ bản đồ để xem ranh giới.
      </small>
      <div ref={element} className="map" aria-label={'Bản đồ ' + area} />
      {failed && (
        <p className="muted">Một phần bản đồ chưa tải được. Bạn vẫn có thể gửi địa chỉ bằng chữ.</p>
      )}
      <div className="map-title">
        <button
          type="button"
          className="link"
          onClick={() => {
            if (map.current) put(map.current.getCenter())
          }}
        >
          <MapPin />
          Ghim giữa bản đồ
        </button>
        {point && (
          <button
            type="button"
            className="link"
            onClick={() => {
              change(null)
              setNotice('')
            }}
          >
            Bỏ ghim
          </button>
        )}
      </div>
      <small role="status">
        {notice ||
          (point
            ? 'Đã ghim. Kéo ghim để điều chỉnh.'
            : 'Chạm bản đồ để ghim nếu cần. OpenStreetMap cung cấp bản đồ khu vực đang xem.')}
      </small>
    </div>
  )
}
