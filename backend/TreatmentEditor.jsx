import { useRef, useState } from 'react'
import { ArrowUp, ArrowDown, GripVertical, Trash2 } from 'lucide-react'
import { prepare, usePhoto } from './photos.jsx'
import { Treatment } from '../src/Treatment.tsx'
import { themeVars, defaultTheme } from '../src/theme.ts'
import { nextId } from './records.js'
const languages = { vi: '🇻🇳 Tiếng Việt', en: '🇬🇧 English', ko: '🇰🇷 한국어', 'zh-CN': '🇨🇳 简体中文' }
export function copyService(c, v) {
  const clone = structuredClone(v)
  const name = v.name.slice(0, 62)
  let n = 1
  do {
    clone.name = name + ' · Bản sao ' + n++
  } while (c.services.some((s) => s.name.toLowerCase() === clone.name.toLowerCase()))
  if (v.id >= 5 && v.id <= 40) clone.catalogPhoto ??= v.id
  return {
    ...clone,
    id: nextId(c, 'services'),
    steps: clone.steps ?? [],
    active: false,
    featured: false,
  }
}
export function TreatmentEditor({ v, c, patch, busy, process }) {
  const [lang, language] = useState('vi'),
    [mode, changeMode] = useState('spa'),
    [minutes, choose] = useState(),
    [error, fail] = useState('')
  const list = useRef(null)
  const steps = v.steps ?? [],
    photos = v.gallery ?? []
  const urls = [
    usePhoto(photos[0]),
    usePhoto(photos[1]),
    usePhoto(photos[2]),
    usePhoto(photos[3]),
    usePhoto(photos[4]),
    usePhoto(photos[5]),
  ]
  const id = v.catalogPhoto ?? v.id
  const image =
    usePhoto(v.image) || (id >= 5 && id <= 40 ? '/images/tn-services/' + id + '.jpg' : '')
  const isVi = lang === 'vi'
  const values = isVi ? v : (v.details?.[lang] ?? {})
  const update = (key, value) =>
    patch(
      isVi ? { [key]: value } : { details: { ...v.details, [lang]: { ...values, [key]: value } } },
    )
  function field(key, label, max = 600) {
    const props = {
      maxLength: max,
      value: values[key] ?? '',
      placeholder: !isVi ? v[key] : '',
      onChange: (e) => update(key, e.target.value),
    }
    return (
      <label>
        {label}
        {max < 100 ? <input {...props} /> : <textarea rows={2} {...props} />}
      </label>
    )
  }
  function move(from, to) {
    if (to < 0 || to >= steps.length || from === to) return
    const next = [...steps]
    next.splice(to, 0, ...next.splice(from, 1))
    patch({ steps: next })
  }
  async function upload(e) {
    const files = Array.from(e.target.files)
    e.target.value = ''
    if (files.length + photos.length > 6) {
      fail('Tối đa 6 ảnh bổ sung.')
      return
    }
    process(true)
    fail('')
    try {
      const images = [...photos]
      for (const file of files) images.push(await prepare(file, 'gallery'))
      patch({ gallery: images })
    } catch (e) {
      fail(e.message)
    } finally {
      process(false)
    }
  }
  const selected = v.minutes.includes(minutes) ? minutes : v.minutes[0]
  const current = v[mode + 'Available'] !== false ? mode : mode === 'spa' ? 'home' : 'spa'
  return (
    <div className="treat-editor">
      <fieldset>
        <legend>Thư viện ảnh · {photos.length}/6</legend>
        <p>Ảnh chính xuất hiện đầu tiên. Ảnh bổ sung chỉ hiển thị trong chi tiết dịch vụ.</p>
        <div className="row">
          {photos.map((key, i) => (
            <div key={i}>
              <img
                src={urls[i] || undefined}
                alt={'Ảnh bổ sung ' + (i + 1)}
                width="112"
                height="76"
              />
              <div className="row">
                <button
                  type="button"
                  className="alt"
                  disabled={busy || !i}
                  aria-label={'Đưa ảnh ' + (i + 1) + ' lên trước'}
                  onClick={() => {
                    const a = [...photos]
                    a.splice(i - 1, 0, ...a.splice(i, 1))
                    patch({ gallery: a })
                  }}
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="red"
                  aria-label={'Gỡ ảnh bổ sung ' + (i + 1)}
                  onClick={() => patch({ gallery: photos.filter((_, j) => i !== j) })}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
        {photos.length < 6 && (
          <label>
            Thêm ảnh bổ sung
            <input
              type="file"
              multiple
              disabled={busy}
              accept="image/jpeg,image/png,image/webp"
              onChange={upload}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
      </fieldset>
      <fieldset>
        <legend>Nội dung chi tiết</legend>
        <label>
          Ngôn ngữ nội dung
          <select value={lang} onChange={(e) => language(e.target.value)}>
            {Object.entries(languages).map(([k, title]) => (
              <option key={k} value={k}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <small>
          {isVi
            ? 'Tên và mô tả tiếng Việt ở phía trên. Thứ tự các bước dùng chung cho cả bốn ngôn ngữ.'
            : 'Để trống để dùng bản dịch có sẵn hoặc tiếng Việt. Thêm, xóa và sắp xếp bước trong bản tiếng Việt.'}
        </small>
        {!isVi && (
          <>
            {field('name', 'Tên bản dịch', 80)}
            {field('category', 'Danh mục bản dịch', 60)}
            {field('description', 'Mô tả bản dịch', 450)}
          </>
        )}
        {field('benefits', 'Lợi ích')}
        {field('audience', 'Đối tượng phù hợp')}
        {field('notes', 'Lưu ý trước khi đặt')}
        <h3>Các bước trong liệu trình · {steps.length}</h3>
        {isVi && (
          <small>
            Kéo tay cầm hoặc dùng nút mũi tên. Xóa một bước sẽ xóa cả bản dịch của bước đó.
          </small>
        )}
        <div ref={list}>
          {steps.map((s, i) => (
            <div key={i} className="treat-step" data-step={i}>
              {isVi && (
                <button
                  type="button"
                  className="alt grip"
                  aria-label={'Kéo bước ' + (i + 1)}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    e.currentTarget.parentElement.classList.add('moving')
                  }}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                    if (e.clientY < 68) window.scrollBy(0, -18)
                    if (e.clientY > innerHeight - 100) window.scrollBy(0, 18)
                    const target = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest('[data-step]')
                    for (const row of list.current.children)
                      row.classList.toggle('target', row === target)
                  }}
                  onLostPointerCapture={() => {
                    for (const row of list.current.children)
                      row.classList.remove('moving', 'target')
                  }}
                  onPointerUp={(e) => {
                    const target = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest('[data-step]')
                    if (target && list.current.contains(target))
                      move(i, Number(target.dataset.step))
                  }}
                >
                  <GripVertical size={17} />
                </button>
              )}
              <label>
                Bước {i + 1}
                {!isVi && <small>{s.vi}</small>}
                <textarea
                  rows={2}
                  required={isVi}
                  maxLength={240}
                  value={s[lang] ?? ''}
                  onChange={(e) =>
                    patch({
                      steps: steps.map((x, j) => (i === j ? { ...x, [lang]: e.target.value } : x)),
                    })
                  }
                />
              </label>
              {isVi && (
                <div className="row">
                  <button
                    type="button"
                    className="alt"
                    aria-label={'Đưa bước ' + (i + 1) + ' lên'}
                    disabled={!i}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    className="alt"
                    aria-label={'Đưa bước ' + (i + 1) + ' xuống'}
                    disabled={i === steps.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    type="button"
                    className="red"
                    aria-label={'Xóa bước ' + (i + 1)}
                    onClick={() => {
                      if (
                        !Object.values(s).some(Boolean) ||
                        confirm('Xóa bước ' + (i + 1) + ' cùng các bản dịch?')
                      )
                        patch({ steps: steps.filter((_, j) => i !== j) })
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {isVi && (
          <button
            type="button"
            className="alt"
            disabled={steps.length >= 50}
            onClick={() => {
              patch({ steps: [...steps, { vi: '' }] })
              requestAnimationFrame(() =>
                list.current?.lastElementChild?.querySelector('textarea')?.focus(),
              )
            }}
          >
            Thêm bước liệu trình
          </button>
        )}
      </fieldset>
      <details className="treat-preview">
        <summary>Xem trước chi tiết dịch vụ · {languages[lang]}</summary>
        <div className="row">
          {['spa', 'home'].map((k) => (
            <button
              key={k}
              type="button"
              className={current === k ? '' : 'alt'}
              disabled={v[k + 'Available'] === false}
              onClick={() => changeMode(k)}
            >
              {k === 'spa' ? 'Giá tại spa' : 'Giá tại nhà'}
            </button>
          ))}
        </div>
        <small>
          Giá cơ sở. Tiệm có bảng giá riêng sẽ áp dụng giá của tiệm khi khách chọn địa điểm.
        </small>
        <div
          className="modal-body"
          style={{
            ...themeVars({ ...defaultTheme, ...c.theme }),
            '--serif': c.theme?.font === 'sans' ? 'Vietnam, sans-serif' : 'Lora, Georgia, serif',
          }}
        >
          <Treatment
            item={v}
            locale={lang}
            mode={current}
            duration={selected}
            select={choose}
            rate={(n) => v[current][v.minutes.indexOf(n)] ?? 0}
            cover={
              <span
                className="picture"
                style={{
                  backgroundImage: 'url(/images/services.webp)',
                  backgroundSize: '201% auto',
                  backgroundPosition: (v.photo % 2 ? '100% ' : '0 ') + (v.photo > 1 ? '99%' : '1%'),
                }}
              >
                {image && <img src={image} alt="" />}
              </span>
            }
            gallery={urls.filter(Boolean)}
          />
        </div>
      </details>
    </div>
  )
}
