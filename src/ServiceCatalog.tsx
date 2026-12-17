import { t } from './i18n'
import { useEffect, useState } from 'react'
import { ArrowRight, Clock3, Heart, Search, X } from 'lucide-react'
import { catalog, services, money, modes, primaryAvailable, serviceAvailable, type Mode } from './booking'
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
  const items = services.map((service, id) => ({ service, id })).filter(({ service }) => primaryAvailable(service, mode))
  const homeAddons = mode === 'home' ? services.filter(s => s.homeAddon && serviceAvailable(s, mode)) : []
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
  const compact=filter==='Nổi bật'&&!expanded
  const search = searchable(term)
  useEffect(() => {
    if (!tabs.includes(filter)) setFilter(tabs[0])
  }, [tabs.join('|'), filter])
  const matching = filter === 'Nổi bật'
    ? [...featured.filter(item => highlights.has(item.id)), ...featured.filter(item => !highlights.has(item.id))]
    : items.filter(({ service }) =>
        (filter === 'Tất cả' || (service.category || 'Khác') === filter) &&
        searchable([service.name, service.category, t(service.name), t(service.category)].join(' ')).includes(search))
  const limit=filter==='Nổi bật'?catalog.theme.featuredCount:8
  const shown = expanded ? matching : matching.slice(0, limit)
  function changeFilter(value: string) {
    setFilter(value)
    if (value === 'Nổi bật') setTerm('')
    setExpanded(false)
  }
  return (
    <section className="wrap services spa-catalog" id="dich-vu">
      <div className={'section-title'+(compact?' featured-head':'')}>
        <h2>{t(catalog.theme.servicesTitle)}</h2>
         {compact?<button className="link" onClick={()=>changeFilter('Tất cả')}>{t(catalog.theme.allTitle)} <ArrowRight size={17}/></button>:<div className="home-search">
          <Search aria-hidden="true" />
          <input type="search" placeholder={t("Tìm dịch vụ, liệu trình…")} aria-label={t("Tìm trong tất cả dịch vụ")}
            value={term} onChange={event => { setTerm(event.target.value); changeFilter('Tất cả') }} />
          {term && <button aria-label={t("Xóa tìm kiếm")} onClick={() => setTerm('')}><X /></button>}
        </div>}
      </div>
      {!compact&&<><div className="catalog-tabs" role="group" aria-label={t("Nhóm dịch vụ")}>
        {tabs.map(tab => <button key={tab} aria-pressed={filter === tab} onClick={() => changeFilter(tab)}>{t(tab)}</button>)}
      </div>
      <div className="catalog-status" role="status">
        {search && matching.length + t(' kết quả · ')}{t("Giá")} {t(modes[mode]).toLowerCase()}
      </div></>}
      <div className="cards">
        {shown.map(({ service, id }) => (
          <article className="card" key={id}>
            <button className="card-main" onClick={() => select(id)}>
              <ServiceImage id={id} />
              <span className="card-body">
                <small className="catalog-category">{t(service.category) || t('Dịch vụ')}</small>
                <b>{t(service.name)}</b>
                <span><Clock3 />{service.estimatedDuration && t('Dự kiến ')}{service.minutes[0]}
                  {service.minutes.length > 1 && '–' + Math.max(...service.minutes)} {t("phút")}</span>
                <span><strong>{service.minutes.length > 1 && t('Từ ')}{money(Math.min(...service[mode]))}
                  {service.unit && ' / ' + t(service.unit)}</strong><ArrowRight /></span>
              </span>
            </button>
            <button className="heart" aria-label={t('Yêu thích ') + t(service.name)} aria-pressed={favorite.includes(id)}
              disabled={saving} onClick={() => toggle(id)}><Heart fill={favorite.includes(id) ? 'currentColor' : 'none'} /></button>
          </article>
        ))}
      </div>
      {!matching.length && <div className="empty">
        <p>{t("Chưa tìm thấy dịch vụ phù hợp.")}</p>
        <button className="outline" onClick={() => { setTerm(''); changeFilter('Tất cả') }}>{t("Xem tất cả dịch vụ")}</button>
      </div>}
      {matching.length > limit && <button className="catalog-more" onClick={() => {
        if (expanded) document.getElementById('dich-vu')?.scrollIntoView()
        setExpanded(!expanded)
      }}>{expanded ? t('Thu gọn') : t('Xem thêm ') + (matching.length - limit) + t(' dịch vụ')}</button>}
      {!!homeAddons.length && <details className="home-addons">
        <summary>{t('Dịch vụ đi kèm tại nhà')}</summary>
        <p>{t('Chọn các dịch vụ này khi hoàn tất đặt massage body tại nhà.')}</p>
        <ul>{homeAddons.map(s => <li key={s.name}>{t(s.name)}</li>)}</ul>
      </details>}
    </section>
  )
}
