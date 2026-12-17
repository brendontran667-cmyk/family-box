import { t } from './i18n'
import { useState } from 'react'
import { Clock3, MapPin, Store } from 'lucide-react'
import { Modal } from './Controls'
import { catalog, services, money, price, locationLabel } from './booking'
import { imageUrl } from './Media'
import './guest-venues.css'

function VenuePhoto({ name, src }: { name: string; src?: string }) {
  const [failed, setFailed] = useState(false)
  return src && !failed ? <img src={src} alt={name} loading="lazy" onError={() => setFailed(true)} /> :
    <div className="venue-placeholder"><Store size={34}/><small>{t("Chưa có ảnh tiệm")}</small></div>
}

export function PartnerSpas({ book, ratings }: { ratings?:Record<number,{total:number,count:number}>, book: (spaId: number, area: string, ids: number[], duration?: number) => void }) {
  const [detailId, show] = useState<number | null>(null)
  const [here,locate]=useState<GeolocationCoordinates>()
  const [failed,fail]=useState(false)
  const distance=(s:typeof catalog.spas[number])=>{
    if(!here||s.lat==null||s.lng==null)return Infinity
    const rad=Math.PI/180
    const h=Math.sin((s.lat-here.latitude)*rad/2)**2+Math.cos(s.lat*rad)*Math.cos(here.latitude*rad)*Math.sin((s.lng-here.longitude)*rad/2)**2
    return 12742*Math.asin(Math.min(1,Math.sqrt(h)))
  }
  if (!catalog.spas.length) return null
  return <section id="spa-lien-ket" className="wrap partner-spas">
    <h2>{t(catalog.theme.spaTitle)}</h2>
    {navigator.geolocation&&catalog.spas.some(s=>s.lat!=null&&s.lng!=null)&&!here&&<button className="link" onClick={()=>navigator.geolocation.getCurrentPosition(p=>{fail(false);locate(p.coords)},()=>fail(true),{timeout:10000})}>{t('Xem khoảng cách')}</button>}
    {failed&&<p role="status">{t('Không lấy được vị trí.')}</p>}
    <div className="venue-list">{[...catalog.spas].sort((a,b)=>distance(a)-distance(b)).map(spa => {
      const rating=ratings?.[spa.id]
      const area = catalog.areas.find(item => item.id === spa.area)
      const ids = spa.services.filter(id => services[id]?.active && services[id]?.spaAvailable !== false)
      const groups = [...new Set(ids.map(id => services[id].category).filter(Boolean))]
      const address = [spa.address, locationLabel(area?.name || '', catalog.city)].filter(Boolean).join(', ')
      const destination = encodeURIComponent(spa.lat!=null&&spa.lng!=null?spa.lat+','+spa.lng:address)
      return <article className="venue-card" key={spa.id}>
        <VenuePhoto name={spa.name} src={imageUrl(spa.image)}/>
        <div><h3>{spa.logo&&<img src={imageUrl(spa.logo)} width="36" height="36" alt=""/>} {spa.name}</h3>
          {Number.isFinite(distance(spa))&&<b>≈ {distance(spa).toFixed(1)} km </b>}
          {rating&&<b>★ {(rating.total/rating.count).toFixed(1)}/5 ({rating.count}) · {t('Kỹ thuật viên')}</b>}
          {spa.accepting===false && <p>{t("Tạm ngừng nhận lịch")}</p>}
          {spa.staffed === false && <p>{t("Chưa có KTV được phân công tại tiệm.")}</p>}
          <p><MapPin aria-hidden="true"/>{[spa.address, area?.name].filter(Boolean).join(', ')}</p>
          <p><Clock3 aria-hidden="true"/>{spa.open} – {spa.close}</p>
          {groups.length > 0 && <details><summary>{t("Dịch vụ tại tiệm (")}{ids.length})</summary><p>{groups.map(g => t(g)).join(' · ')}</p></details>}
          <button className="outline venue-more" onClick={() => show(spa.id)}>{t("Xem chi tiết")}</button>
          {spa.accepting!==false && area && ids.length > 0 && <button className="primary" onClick={() => book(spa.id, area.name, ids)}>{t("Chọn tiệm này")}</button>}
        </div>
        {detailId === spa.id && <Modal title={spa.name} close={() => show(null)}>
          <div className="venue-details">
            <VenuePhoto name={spa.name} src={imageUrl(spa.image)}/>
            <p><MapPin size={18}/>{address}</p>
            {spa.phone&&<a href={'tel:'+spa.phone}>{spa.phone}</a>}
            {spa.gallery?.map(img=><VenuePhoto key={img} src={imageUrl(img)} name={spa.name}/>)}
            <p><Clock3 size={18}/>{spa.open} – {spa.close}</p>
            <iframe title={t('Bản đồ ') + spa.name} src={'https://maps.google.com/maps?q=' + destination + '&output=embed'}
              loading="lazy" referrerPolicy="no-referrer-when-downgrade"/>
            <a className="link" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination=' + destination}>{t("Chỉ đường trên Google Maps")}</a>
            <h3>{t("Dịch vụ và bảng giá")}</h3>
            {!ids.length && <p>{t("Tiệm chưa mở dịch vụ đặt lịch.")}</p>}
            {Array.from(new Set(ids.map(id => services[id].category || t('Dịch vụ')))).map(group =>
              <section key={group}><h4>{t(group)}</h4>{ids.filter(id => (services[id].category || t('Dịch vụ')) === group).map(id =>
                <div className="venue-offer" key={id}><b>{t(services[id].name)}</b>
                  {services[id].minutes.map(duration => <button key={duration} disabled={spa.accepting===false} className="venue-rate"
                    aria-label={t('Chọn ') + t(services[id].name) + ', ' + duration + t(' phút')}
                    onClick={() => { if (area) { show(null); book(spa.id, area.name, [id], duration) } }}>
                    <span>{services[id].estimatedDuration && t('Dự kiến ')}{duration} {t("phút")}</span>
                    <strong>{money(price(id,'spa',duration,spa.id))}{services[id].unit && ' / ' + t(services[id].unit)}</strong>
                    <span>{t("Chọn giờ")}</span>
                  </button>)}
                </div>)}</section>)}
          </div>
        </Modal>}
      </article>
    })}</div>
  </section>
}
