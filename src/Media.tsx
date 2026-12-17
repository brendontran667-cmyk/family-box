import { apiURL } from './api'
import { mediaKey } from './theme'
import { services } from './booking'

export function imageUrl(key?: string) {
  if (
    window.parent !== window &&
    location.search === '?tnPreview=1' &&
    key &&
    /^data:image\/(png|jpeg);base64,/.test(key)
  )
    return key
  return key && mediaKey.test(key) ? apiURL + '/media/' + key : undefined
}

export function ServiceImage({ id, photo }: { id: number; photo?: number }) {
  const item = services[id]
  // IDs 5–40 belong to the 36 services in the published TN Spa menu.
  const source = item?.catalogPhoto ?? id
  const catalogPhoto =
    source >= 5 && source <= 40
      ? import.meta.env.BASE_URL + 'images/tn-services/' + source + '.jpg'
      : undefined
  const image = imageUrl(item?.image) || catalogPhoto
  return (
    <span className={'picture p' + (photo ?? item?.photo ?? 0)}>
      {image && (
        <img
          src={image}
          alt=""
          loading="lazy"
          onError={(event) => {
            const img = event.currentTarget
            if (catalogPhoto && img.getAttribute('src') !== catalogPhoto) img.src = catalogPhoto
            else img.hidden = true
          }}
        />
      )}
    </span>
  )
}
