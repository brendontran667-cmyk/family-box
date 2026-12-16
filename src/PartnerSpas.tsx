import { useState } from 'react'
import { Clock3, MapPin, Store } from 'lucide-react'
import { catalog, services } from './booking'
import { imageUrl } from './Media'
import './guest-venues.css'

function VenuePhoto({ name, src }: { name: string; src?: string }) {
  const [failed, setFailed] = useState(false)
  return src && !failed ? <img src={src} alt={name} loading="lazy" onError={() => setFailed(true)} /> :
    <div className="venue-placeholder"><Store size={34}/><small>Chưa có ảnh tiệm</small></div>
}

export function PartnerSpas({ book }: { book: (spaId: number, area: string, ids: number[]) => void }) {
  if (!catalog.spas.length) return null
  return <section id="spa-lien-ket" className="wrap partner-spas">
    <h2>Spa liên kết</h2>
    <div className="venue-list">{catalog.spas.map(spa => {
      const area = catalog.areas.find(item => item.id === spa.area)
      const ids = spa.services.filter(id => services[id]?.active)
      const groups = [...new Set(ids.map(id => services[id].category).filter(Boolean))]
      return <article className="venue-card" key={spa.id}>
        <VenuePhoto name={spa.name} src={imageUrl(spa.image)}/>
        <div><h3>{spa.name}</h3>
          <p><MapPin aria-hidden="true"/>{[spa.address, area?.name].filter(Boolean).join(', ')}</p>
          <p><Clock3 aria-hidden="true"/>{spa.open} – {spa.close}</p>
          {groups.length > 0 && <details><summary>Dịch vụ tại tiệm ({ids.length})</summary><p>{groups.join(' · ')}</p></details>}
          {area && ids.length > 0 && <button className="primary" onClick={() => book(spa.id, area.name, ids)}>Chọn tiệm này</button>}
        </div>
      </article>
    })}</div>
  </section>
}
