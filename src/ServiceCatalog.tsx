import { useState } from 'react'
import { ArrowRight, Clock3, Heart } from 'lucide-react'
import { services, money, type Mode } from './booking'
import { ServiceImage } from './Media'

export function ServiceCatalog({ mode, favorite, toggle, saving, select }: {
  mode: Mode; favorite: number[]; toggle: (id: number) => void; saving: boolean; select: (id: number) => void
}) {
  const [filter, setFilter] = useState('Nổi bật')
  const [expanded, setExpanded] = useState(false)
  const categories = ['Nổi bật', 'Combo', 'Gội dưỡng sinh', 'Massage body', 'Chăm sóc chân', 'Chăm sóc da', 'Salon', 'Dịch vụ thêm', 'Tất cả']
  const matching = services.map((s,id) => ({s,id})).filter(({s}) => s.active && (filter === 'Tất cả' || (filter === 'Nổi bật' ? s.featured : s.category === filter)))
  const shown = expanded ? matching : matching.slice(0, 8)
  return <section className="wrap services spa-catalog" id="dich-vu">
    <div className="section-title"><h2>Khám phá dịch vụ</h2></div>
    <p className="catalog-intro">Chọn liệu trình, combo hoặc dịch vụ thêm và xem giá trước khi đặt lịch.</p>
    <div className="catalog-tabs" aria-label="Nhóm dịch vụ">
      {categories.map(c => <button key={c} aria-pressed={filter === c} onClick={() => {setFilter(c); setExpanded(false)}}>{c}</button>)}
    </div>
    <div className="cards">
      {shown.map(({s,id}) => <article className="card" key={id}>
        <button className="card-main" onClick={() => select(id)}>
          <ServiceImage id={id}/>
          <span className="card-body">
            <small className="catalog-category">{s.category || 'Dịch vụ'}</small>
            <b>{s.name}</b>
            <span><Clock3/> {s.estimatedDuration ? 'Thời lượng dự kiến ' : ''}{s.minutes[0]} phút</span>
            <span><strong>{money(Math.min(...s[mode]))}{s.unit ? ' / '+s.unit : ''}</strong><small className="detail-link">Chi tiết</small><ArrowRight/></span>
          </span>
        </button>
        <button className="heart" aria-label={'Yêu thích '+s.name} aria-pressed={favorite.includes(id)} disabled={saving} onClick={() => toggle(id)}><Heart fill={favorite.includes(id) ? 'currentColor' : 'none'}/></button>
      </article>)}
    </div>
    {!matching.length && <p>Chưa có dịch vụ trong nhóm này.</p>}
    {matching.length > 8 && <button className="catalog-more" onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : 'Xem thêm dịch vụ'}</button>}
  </section>
}
