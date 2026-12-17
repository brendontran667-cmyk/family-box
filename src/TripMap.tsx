import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
type Pin = { at?: number; lat: number; lng: number; label: string }
export function TripMap({
  request,
  travel = false,
}: {
  request: (body?: object) => Promise<Pin[]>
  travel?: boolean
}) {
  const [updated, setUpdated] = useState(0)
  const [open, show] = useState(false),
    [share, setShare] = useState(false),
    [error, note] = useState('')
  const call = useRef(request),
    element = useRef<HTMLDivElement>(null)
  call.current = request
  useEffect(() => {
    if (!open || !element.current) return
    const map = L.map(element.current, { zoomControl: true }).setView([12.68, 108.04], 14)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(map)
    const markers = L.layerGroup().addTo(map)
    let active = true,
      expiry: ReturnType<typeof setTimeout>,
      timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const pins = await call.current()
        if (!active) return
        markers.clearLayers()
        clearTimeout(expiry)
        const at = pins.find((p) => p.at)?.at
        setUpdated(at ?? 0)
        if (at)
          expiry = setTimeout(
            () => {
              markers.clearLayers()
              setUpdated(0)
            },
            Math.max(0, at + 120000 - Date.now()),
          )
        for (const p of pins) {
          const label = document.createElement('span')
          label.textContent = p.label
          L.circleMarker([p.lat, p.lng], { radius: 7 })
            .addTo(markers)
            .bindTooltip(label, { permanent: true })
        }
        if (pins.length)
          map.fitBounds(
            pins.map((p) => [p.lat, p.lng]),
            { maxZoom: 16, padding: [40, 45] },
          )
        note(pins.length ? '' : 'Chưa có điểm ghim cho lịch này.')
      } catch (e) {
        if (active) {
          markers.clearLayers()
          setUpdated(0)
          note((e as Error).message)
        }
      } finally {
        if (active) timer = setTimeout(refresh, 12000)
      }
    }
    void refresh()
    return () => {
      active = false
      clearTimeout(expiry)
      clearTimeout(timer)
      map.remove()
    }
  }, [open])
  useEffect(() => {
    if (!open || !travel || !share || !navigator.geolocation) return
    let last = 0,
      active = true
    const session = crypto.randomUUID()
    const send = call.current
    let pending = Promise.resolve()
    const hide = () => {
      if (document.hidden) setShare(false)
    }
    document.addEventListener('visibilitychange', hide)
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        if (!active || document.hidden || Date.now() - last < 10000) return
        last = Date.now()
        pending = pending
          .then(async () => {
            if (!active) return
            await send({ lat: p.coords.latitude, lng: p.coords.longitude, session })
            if (active) setUpdated(Date.now())
          })
          .catch((e) => {
            if (!active) return
            note(e.message)
            setShare(false)
          })
      },
      (e) => {
        if (active) {
          note(e.message)
          setShare(false)
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000 },
    )
    return () => {
      active = false
      document.removeEventListener('visibilitychange', hide)
      navigator.geolocation.clearWatch(watch)
      if (last) void pending.then(() => send({ stop: true, session })).catch(() => {})
    }
  }, [open, travel, share])
  return (
    <section>
      <button
        type="button"
        onClick={() => {
          show(!open)
          setShare(false)
        }}
      >
        {open ? 'Đóng bản đồ' : 'Bản đồ lịch hẹn'}
      </button>
      {open && (
        <>
          <div ref={element} className="trip-map" />
          {travel && share && (
            <strong role="status">
              {updated ? 'Đang chia sẻ vị trí' : 'Đang chờ tín hiệu GPS'}
            </strong>
          )}
          {updated > 0 && <p>GPS gần nhất · {new Date(updated).toLocaleTimeString('vi-VN')}</p>}
          {travel && !navigator.geolocation && <p>Thiết bị không hỗ trợ GPS.</p>}
          {travel && (
            <button
              type="button"
              disabled={!navigator.geolocation}
              onClick={() => {
                setUpdated(0)
                setShare(!share)
              }}
            >
              {share ? 'Dừng gửi vị trí' : 'Chia sẻ vị trí với khách và quản trị khi đang đi'}
            </button>
          )}
          {travel && (
            <p>
              Khách của lịch và quản trị viên thấy vị trí khi bạn bật chia sẻ và mở bản đồ. Điểm cũ
              tự ẩn sau 2 phút hoặc khi kết thúc di chuyển.
            </p>
          )}
          <small>{error}</small>
        </>
      )}
    </section>
  )
}
