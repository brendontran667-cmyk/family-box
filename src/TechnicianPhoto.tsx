import { useState } from 'react'
import { imageUrl } from './Media'
import { t } from './i18n'
export function TechnicianPhoto({ name, image }: { name: string; image?: string }) {
  const [failed, setFailed] = useState(false)
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toLocaleUpperCase('vi-VN')
  const src = imageUrl(image)
  return src && !failed ? (
    <img
      className="portrait"
      src={src}
      alt={t('Ảnh kỹ thuật viên ') + name}
      loading="eager"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="portrait-fallback" aria-label={t('Chưa có ảnh hồ sơ của ') + name}>
      {initials}
    </span>
  )
}
