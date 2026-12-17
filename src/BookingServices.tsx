import { t } from './i18n'
import { useId, useState } from 'react'
import { Check, Search as SearchIcon } from 'lucide-react'
import { money, services, primaryAvailable } from './booking'
import type { Settings } from './Controls'

export const searchable = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim()

export function BookingServices({ query, update }: Settings) {
  const [term, setTerm] = useState('')
  const heading = useId()
  const groups = new Map<string, number[]>()
  const search = searchable(term)
  services.forEach((item, id) => {
    if (!primaryAvailable(item, query.mode)) return
    const group = item.category || t('Dịch vụ')
    if (!searchable([item.name, group, t(item.name), t(group)].join(' ')).includes(search)) return
    const ids = groups.get(group) || []
    ids.push(id)
    groups.set(group, ids)
  })
  return (
    <div className="booking-services">
      <label className="booking-search">
        <SearchIcon size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label={t("Tìm dịch vụ")}
          placeholder={t("Tìm tên dịch vụ hoặc nhóm")}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
        />
      </label>
      <div className="booking-options">
        {Array.from(groups, ([group, ids], index) => (
          <section key={group} aria-labelledby={heading + index}>
            <h4 id={heading + index}>{t(group)}</h4>
            {ids.map((id) => {
              const item = services[id]
              const selected = id === query.service
              return (
                <button
                  type="button"
                  key={id}
                  aria-pressed={selected}
                  onClick={() => update({ service: id })}
                >
                  <span>{t(item.name)}</span>
                  <small>
                    {item.minutes.length > 1 && t('Từ ')}
                    {money(Math.min(...item[query.mode]))}
                    {item.unit && ' / ' + t(item.unit)}
                  </small>
                  {selected && <Check size={16} aria-hidden="true" />}
                </button>
              )
            })}
          </section>
        ))}
        {!groups.size && <p role="status">{t("Chưa tìm thấy dịch vụ phù hợp.")}</p>}
      </div>
    </div>
  )
}
