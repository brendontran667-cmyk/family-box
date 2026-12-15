import { apiURL } from './api'
import { mediaKey } from './theme'
import { services } from './booking'

export function imageUrl(key?: string) {
  return key && mediaKey.test(key) ? apiURL + '/media/' + key : undefined
}

export function ServiceImage({ id, photo }: { id: number; photo?: number }) {
  const item = services[id]
  const image = imageUrl(item?.image)
  return (
    <span className={'picture p' + (photo ?? item?.photo ?? 0)}>
      {image && (
        <img
          src={image}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.hidden = true
          }}
        />
      )}
    </span>
  )
}
