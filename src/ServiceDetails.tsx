import { useState } from 'react'
import { language } from './i18n'
import { imageUrl, ServiceImage } from './Media'
import { price, catalog, type Search } from './booking'
import { Treatment } from './Treatment'
import './service-details.css'

export function ServiceDetails({
  value,
  book,
}: {
  value: Search
  book: (duration: number) => void
}) {
  const item = catalog.services[value.service]
  const [duration, select] = useState(value.duration)
  return (
    <Treatment
      item={item}
      mode={value.mode}
      duration={duration}
      select={select}
      locale={language}
      rate={(minutes) => price(value.service, value.mode, minutes, value.spaId)}
      cover={<ServiceImage id={value.service} />}
      gallery={(item.gallery ?? []).map(imageUrl).filter((v): v is string => !!v)}
      book={() => book(duration)}
    />
  )
}
