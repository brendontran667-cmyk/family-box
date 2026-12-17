import { tokenFor } from '../src/email.ts'
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Upload, X } from 'lucide-react'
import { mediaKey } from '../src/theme.ts'

export const shop = 'https://tn-spa-bmt-667.web.app/'
export function usePhoto(image) {
  const [loaded, set] = useState(null)
  const isPrivate = document.getElementById('root')?.dataset.config && mediaKey.test(image)
  useEffect(() => {
    if (!isPrivate) return
    const controller = new AbortController()
    let url
    tokenFor()
      .then((token) =>
        fetch('/ops/media/' + image, {
          headers: { 'X-FamilyBox-Session': token },
          signal: controller.signal,
        }),
      )
      .then(async (res) => {
        if (!res.ok) return
        const blob = await res.blob()
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        set({ image, url })
      })
      .catch(() => {})
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [image, isPrivate])
  if (isPrivate) return loaded?.image === image ? loaded.url : ''
  return photoUrl(image)
}
export function PrivatePhoto({ image, className }) {
  const url = usePhoto(image)
  return url ? <img alt="" src={url} className={className} /> : null
}
function photoUrl(image) {
  if (!image) return ''
  if (mediaKey.test(image)) return '/ops/media/' + image
  return /^data:image\/(png|jpeg);base64,/.test(image) ? image : ''
}

// Resample locally. This also removes the original file name and EXIF location.
export async function prepare(file, kind) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Hãy chọn ảnh JPG, PNG hoặc WebP.')
  if (file.size > 12 * 1024 * 1024) throw new Error('Ảnh gốc vượt quá 12 MB.')
  const src = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = src
    await img.decode().catch(() => {
      throw new Error('Không đọc được ảnh. Hãy chọn tệp khác.')
    })
    const max = { hero: 1920, logo: 480, staff: 720, gallery: 960, services: 1100, spas: 1100 }[kind]
    let scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    for (let attempt = 0; attempt < 7; attempt++) {
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const ctx = canvas.getContext('2d')
      if (kind !== 'logo') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const result = canvas.toDataURL(kind === 'logo' ? 'image/png' : 'image/jpeg', 0.86)
      if (result.startsWith('data:image/') && result.length < (kind==='gallery'?360000:1800000)) return result
      scale *= 0.76
    }
    throw new Error('Không thể thu nhỏ ảnh này. Hãy thử ảnh khác.')
  } finally {
    URL.revokeObjectURL(src)
  }
}

const labels = {
  logo: 'Logo',
  hero: 'Ảnh bìa',
  services: 'Ảnh dịch vụ',
  staff: 'Ảnh kỹ thuật viên',
  spas: 'Ảnh spa',
}
const hints = {
  logo: 'Ảnh vuông, ưu tiên PNG nền trong.',
  hero: 'Ảnh ngang rộng, chủ thể ở bên phải.',
  services: 'Ảnh ngang, tỷ lệ khoảng 3:2.',
  staff: 'Ảnh vuông, khuôn mặt ở giữa. Khách sẽ thấy khi chọn giờ.',
  spas: 'Ảnh ngang, hiển thị khi khách chọn tiệm.',
}
export function PhotoInput({ kind, value, change, busy, processing }) {
  const input = useRef(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const [error, fail] = useState('')
  const [loading, setLoading] = useState(false)
  const title = labels[kind]
  const url = usePhoto(value)
  async function select(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    fail('')
    setLoading(true)
    processing(true)
    try {
      const image = await prepare(file, kind)
      if (mounted.current) change(image)
    } catch (e) {
      fail(e.message)
    } finally {
      processing(false)
      setLoading(false)
    }
  }
  return (
    <div className="photo-field">
      <div className={'thumb ' + kind}>
        {url ? <img src={url} alt={title} /> : <ImagePlus size={24} />}
      </div>
      <div>
        <b>{title}</b>
        <small>{hints[kind]}</small>
        <input
          ref={input}
          type="file"
          hidden
          aria-label={title}
          accept="image/jpeg,image/png,image/webp"
          onChange={select}
          disabled={busy}
        />
        <div className="row">
          <button
            type="button"
            className="alt"
            disabled={busy}
            onClick={() => input.current.click()}
          >
            <Upload size={16} />
            {loading ? 'Đang xử lý…' : value ? 'Đổi ảnh' : 'Chọn ảnh'}
          </button>
          {value && (
            <button
              type="button"
              className="remove-photo"
              disabled={busy}
              aria-label={'Gỡ ' + title.toLowerCase()}
              onClick={() => {
                fail('')
                change('')
              }}
            >
              <X size={16} />
              Gỡ
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
