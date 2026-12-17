import { useState, type ReactNode } from 'react'
import { money, type Mode, type Service, type ServiceLanguage } from './booking'
import { translations } from './translations'
type Locale = 'vi' | ServiceLanguage
type Props = {
  item: Service
  locale: Locale
  mode: Mode
  duration: number
  select: (minutes: number) => void
  rate: (minutes: number) => number
  cover: ReactNode
  gallery: string[]
  book?: () => void
}
export function Treatment({
  item,
  locale,
  mode,
  duration,
  select,
  rate,
  cover,
  gallery,
  book,
}: Props) {
  const [index, show] = useState(0)
  const current = index > gallery.length ? 0 : index
  const lang = locale === 'vi' ? undefined : item.details?.[locale]
  const t = (text = '') =>
    locale === 'vi' || !Object.hasOwn(translations, text)
      ? text
      : translations[text][{ en: 0, ko: 1, 'zh-CN': 2 }[locale]]
  const steps = item.steps ?? []
  const description = lang?.description || t(item.description)
  const name = lang?.name || t(item.name)
  return (
    <article className="service-details" lang={locale}>
      {current ? (
        <span className="picture">
          <img src={gallery[current - 1]} alt={name} />
        </span>
      ) : (
        cover
      )}
      {gallery.length > 0 && (
        <div className="treatment-options">
          {[0, ...gallery.map((_, i) => i + 1)].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={t('Ảnh dịch vụ') + ' ' + (i + 1)}
              aria-pressed={i === current}
              onClick={() => show(i)}
            >
              {i ? <img src={gallery[i - 1]} alt="" /> : cover}
            </button>
          ))}
        </div>
      )}
      <small>{lang?.category || t(item.category)}</small>
      <h3>{name}</h3>
      {item.minutes.length > 1 && (
        <div className="treatment-options">
          {item.minutes.map((n, i) => (
            <button type="button" key={i} aria-pressed={duration === n} onClick={() => select(n)}>
              {n} {t('phút')} · {money(rate(n))}
            </button>
          ))}
        </div>
      )}
      <dl>
        <div>
          <dt>{t(item.estimatedDuration ? 'Thời lượng dự kiến' : 'Thời lượng')}</dt>
          <dd>
            {duration} {t('phút')}
          </dd>
        </div>
        <div>
          <dt>
            {t('Giá')} {t(mode === 'home' ? 'tại nhà' : 'tại spa')}
          </dt>
          <dd>
            {money(rate(duration))}
            {item.unit && ' / ' + t(item.unit)}
          </dd>
        </div>
      </dl>
      {description && description !== name && <p>{description}</p>}
      {!!steps.length && (
        <>
          <h4>{t('Các bước trong liệu trình')}</h4>
          <ol>
            {steps.map((s, i) => (
              <li key={i}>{s[locale] || t(s.vi)}</li>
            ))}
          </ol>
        </>
      )}
      {(
        [
          ['benefits', 'Lợi ích'],
          ['audience', 'Phù hợp với'],
          ['notes', 'Lưu ý trước khi đặt'],
        ] as const
      ).map(([key, label]) => {
        const text = lang?.[key] || t(item[key])
        return text ? (
          <section key={key}>
            <h4>{t(label)}</h4>
            <p>{text}</p>
          </section>
        ) : null
      })}
      <div className="detail-action">
        <button type="button" className="primary" disabled={!book} onClick={book}>
          {t('Chọn giờ đặt lịch')}
        </button>
      </div>
    </article>
  )
}
