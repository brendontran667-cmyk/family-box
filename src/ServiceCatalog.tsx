import { useState } from 'react'
import { ArrowRight, Clock3, Heart, Search, X } from 'lucide-react'
import { services, money, modes, type Mode } from './booking'
import { searchable } from './BookingServices'
import { ServiceImage } from './Media'

type Props = {
  mode: Mode
  favorite: number[]
  toggle: (id: number) => void
  saving: boolean
  select: (id: number) => void
}

export function ServiceCatalog({ mode, favorite, toggle, saving, select }: Props) {
  const items = services.map((service, id) => ({ service, id })).filter(({ service }) => service.active)
  const categories = [...new Set(items.map(({ service }) => service.category || 'Khác'))]
  const featured = items.filter(({ service }) => service.featured)
  // Give each featured category a place in the first row before repeating it.
  const first = new Map<string, number>()
  for (const { service, id } of featured) {
    const category = service.category || 'Khác'
    if (category !== 'Dịch vụ thêm' && !first.has(category)) first.set(category, id)
  }
  const highlights = new Set(first.values())
  const tabs = [...(featured.length ? ['Nổi bật'] : []), 'Tất cả', ...categories]
  const [filter, setFilter] = useState(tabs[0])
  const [term, setTerm] = useState('')
  const [expanded, setExpanded] = useState(false)
  const search = searchable(term)
  const matching = filter === 'Nổi bật'
    ? [...featured.filter(item => highlights.has(item.id)), ...featured.filter(item => !highlights.has(item.id))]
    : items.filter(({ service }) =>
        (filter === 'Tất cả' || (service.category || 'Khác') === filter) &&
        searchable(service.name + ' ' + (service.category || '')).includes(search))
  const shown = expanded ? matching : matching.slice(0, 8)
  function changeFilter(value: string) {
    setFilter(value)
    if (value === 'Nổi bật') setTerm('')
    setExpanded(false)
  }
  return (
    <section className="wrap services spa-catalog" id="dich-vu">
      <div className="section-title">
        <h2>Khám phá dịch vụ</h2>
        <div className="home-search">
          <Search aria-hidden="true" />
          <input type="search" placeholder="Tìm dịch vụ, liệu trình…" aria-label="Tìm trong tất cả dịch vụ"
            value={term} onChange={event => { setTerm(event.target.value); changeFilter('Tất cả') }} />
          {term && <button aria-label="Xóa tìm kiếm" onClick={() => setTerm('')}><X /></button>}
        </div>
      </div>
      <div className="catalog-tabs" role="group" aria-label="Nhóm dịch vụ">
        {tabs.map(tab => <button key={tab} aria-pressed={filter === tab} onClick={() => changeFilter(tab)}>{tab}</button>)}
      </div>
      <div className="catalog-status" role="status">
        {search && matching.length + ' kết quả · '}Giá {modes[mode].toLowerCase()}
      </div>
      <div className="cards">
        {shown.map(({ service, id }) => (
          <article className="card" key={id}>
            <button className="card-main" onClick={() => select(id)}>
              <ServiceImage id={id} />
              <span className="card-body">
                <small className="catalog-category">{service.category || 'Dịch vụ'}</small>
                <b>{service.name}</b>
                <span><Clock3 />{service.estimatedDuration && 'Dự kiến '}{service.minutes[0]}
                  {service.minutes.length > 1 && '–' + Math.max(...service.minutes)} phút</span>
                <span><strong>{service.minutes.length > 1 && 'Từ '}{money(Math.min(...service[mode]))}
                  {service.unit && ' / ' + service.unit}</strong><ArrowRight /></span>
              </span>
            </button>
            <button className="heart" aria-label={'Yêu thích ' + service.name} aria-pressed={favorite.includes(id)}
              disabled={saving} onClick={() => toggle(id)}><Heart fill={favorite.includes(id) ? 'currentColor' : 'none'} /></button>
          </article>
        ))}
      </div>
      {!matching.length && <div className="empty">
        <p>Chưa tìm thấy dịch vụ phù hợp.</p>
        <button className="outline" onClick={() => { setTerm(''); changeFilter('Tất cả') }}>Xem tất cả dịch vụ</button>
      </div>}
      {matching.length > 8 && <button className="catalog-more" onClick={() => {
        if (expanded) document.getElementById('dich-vu')?.scrollIntoView()
        setExpanded(!expanded)
      }}>{expanded ? 'Thu gọn' : 'Xem thêm ' + (matching.length - 8) + ' dịch vụ'}</button>}
    </section>
  )
}
