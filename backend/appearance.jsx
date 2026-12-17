import { useState } from 'react'
import {
  Monitor,
  Smartphone,
  RotateCcw,
  Check,
  Heart,
  CalendarDays,
  House,
  Store,
  Search,
  Menu,
  ArrowUpRight,
  Eye,
} from 'lucide-react'
import { classicHeadline, customLogo, defaultTheme, hexColor, textLimits, themeVars } from '../src/theme.ts'
import { PhotoInput, usePhoto, shop } from './photos.jsx'

const presets = [
  ['Lá trà', '#1b5b49', '#fffefa'],
  ['Đất nung', '#994832', '#fff4e9'],
  ['Oải hương', '#705082', '#f8f3ff'],
  ['Biển đêm', '#195f78', '#102935'],
]
function Color({ title, value, set }) {
  return (
    <div className="color-field">
      <label>
        {title}
        <input
          type="color"
          value={hexColor.test(value) ? value : '#ffffff'}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <input
        aria-label={'Mã ' + title.toLowerCase()}
        maxLength={7}
        pattern="#[a-fA-F0-9]{6}"
        title="Ví dụ #1b5b49"
        required
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}

function Preview({ c, theme: t }) {
  const [mobile, device] = useState(false)
  const services = c.services.filter((s) => s.active).slice(0, 4)
  const classic = classicHeadline(t)
  const cover = usePhoto(t.hero) || '/images/highlands.jpg'
  return (
    <section className="preview-panel">
      <div className="spread">
        <h2>Xem trước</h2>
        <div className="devices" role="group" aria-label="Thiết bị">
          <button
            type="button"
            title="Máy tính"
            aria-label="Máy tính"
            aria-pressed={!mobile}
            onClick={() => device(false)}
          >
            <Monitor size={19} />
          </button>
          <button
            type="button"
            title="Điện thoại"
            aria-label="Điện thoại"
            aria-pressed={mobile}
            onClick={() => device(true)}
          >
            <Smartphone size={19} />
          </button>
        </div>
      </div>
      <div className={'sample' + (mobile ? ' phone' : '')} style={themeVars(t)}>
        <div className="sample-top">
          <img src={usePhoto(customLogo(t.logo)) || '/tn-logo.png'} alt="" />
          <b>{c.brand}</b>
          {!mobile && <span>Trang chủ　 Dịch vụ　 Đăng nhập</span>}
          <Heart />
          <CalendarDays />
          {mobile && <Menu />}
        </div>
        <div className="sample-hero">
          <img
            src={cover}
            alt=""
            style={{
              objectPosition: t.hero ? t.focus + '% center' : mobile ? '32% center' : 'center',
            }}
          />
          <div>
            <strong>
              {classic?'Chạm vào':t.headline}
              {t.emphasis && <em>{classic?'bình yên':t.emphasis}</em>}
            </strong>
            {classic?<p>{c.city}</p>:<p>
              {t.intro && t.intro + ' ở '}
              {c.city}.
              {t.note && (
                <>
                  <br />
                  {t.note}
                </>
              )}
            </p>}
            <div className="sample-switch">
              <b>
                <House /> Tại nhà
              </b>
              <span>
                <Store /> Tại spa
              </span>
            </div>
          </div>
        </div>
        <div className="sample-search">
          <span>Dịch vụ</span>
          <span>Khu vực</span>
          <span>Thời gian</span>
          <b>
            <Search /> Chọn giờ hẹn
          </b>
        </div>
        <strong className="sample-title">{t.servicesTitle}</strong>
        <div className="sample-cards">
          {services.map((s) => (
            <div key={s.id}>
              <SamplePhoto s={s} />
              <b>{s.name}</b>
            </div>
          ))}
        </div>
        {t.benefits && (
          <div className="sample-benefits">Chủ động chọn giờ · Giá dự kiến · Hủy miễn phí</div>
        )}
      </div>
      <small>Minh họa trang chủ. Chỉ hiển thị cho khách sau khi bạn lưu.</small>
      <a href={shop} target="_blank" rel="noreferrer">
        Mở website đang chạy <ArrowUpRight size={16} />
      </a>
      <button
        type="button"
        className="alt jump"
        onClick={() => document.querySelector('.design').scrollIntoView()}
      >
        Chỉnh sửa
      </button>
    </section>
  )
}

export function Appearance({ c, draft, edit, save, busy, cancel, navigate }) {
  const [processing, process] = useState(false)
  const current = draft || c
  const theme = { ...defaultTheme, ...current.theme }
  const patch = (fields) =>
    edit((old) => ({ ...(old || c), theme: { ...defaultTheme, ...(old || c).theme, ...fields } }))
  const text = (key, title) => (
    <label>
      {title}
      <input
        value={theme[key]}
        required={['headline', 'servicesTitle'].includes(key)}
        maxLength={textLimits[key]}
        onChange={(e) => patch({ [key]: e.target.value })}
      />
    </label>
  )
  const photo = (kind) => (
    <PhotoInput
      kind={kind}
      value={theme[kind]}
      change={(value) => patch({ [kind]: value })}
      processing={process}
      busy={busy || processing}
    />
  )
  return (
    <div className="appearance">
      <form
        className="design"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy && !processing && draft) save({ ...current, theme })
        }}
      >
        <article>
          <h2>Thương hiệu</h2>
          <label>
            Tên thương hiệu
            <input
              value={current.brand}
              required
              maxLength={60}
              onChange={(e) => edit({ ...current, brand: e.target.value })}
            />
          </label>
          {photo('logo')}
          {photo('hero')}
          {theme.hero && (
            <label>
              Vị trí ngang của ảnh bìa · {theme.focus}%
              <input
                type="range"
                min={0}
                max={100}
                value={theme.focus}
                onChange={(e) => patch({ focus: +e.target.value })}
              />
            </label>
          )}
          <small>Chọn ảnh JPG, PNG hoặc WebP tối đa 12 MB. Ảnh được thu nhỏ trước khi lưu.</small>
        </article>
        <article>
          <h2>Màu sắc và kiểu chữ</h2>
          <div className="presets">
            {presets.map(([name, primary, background]) => {
              const selected = primary === theme.primary && background === theme.background
              return (
                <button
                  key={name}
                  className="alt"
                  type="button"
                  aria-pressed={selected}
                  onClick={() => patch({ primary, background })}
                >
                  <i
                    style={{
                      background:
                        'linear-gradient(115deg,' + primary + ' 50%,' + background + ' 50%)',
                    }}
                  />
                  {name}
                  {selected && <Check size={15} />}
                </button>
              )
            })}
          </div>
          <div className="grid">
            <Color
              title="Màu chủ đạo"
              value={theme.primary}
              set={(primary) => patch({ primary })}
            />
            <Color
              title="Màu nền"
              value={theme.background}
              set={(background) => patch({ background })}
            />
          </div>
          <small>Màu chữ được điều chỉnh tự động để dễ đọc.</small>
          <label>
            Kiểu chữ tiêu đề
            <select value={theme.font} onChange={(e) => patch({ font: e.target.value })}>
              <option value="serif">Lora · Thanh lịch</option>
              <option value="sans">Be Vietnam Pro · Hiện đại</option>
            </select>
          </label>
        </article>
        <article>
          <h2>Nội dung trang chủ</h2>
          {text('headline', 'Tiêu đề chính')}
          {text('emphasis', 'Dòng nhấn')}
          {text('intro', 'Lời giới thiệu')}
          <small>Website tự thêm địa danh “{c.city}” sau lời giới thiệu.</small>
          {text('note', 'Thông điệp ngắn')}
          {text('servicesTitle', 'Tiêu đề danh sách dịch vụ')}
          <label className="check">
            <input
              type="checkbox"
              checked={theme.benefits}
              onChange={(e) => patch({ benefits: e.target.checked })}
            />
            Hiện dải tiện ích dưới danh sách dịch vụ
          </label>
        </article>
        <article>
          <h2>Ảnh dịch vụ, spa và kỹ thuật viên</h2>
          <p>
            Vào mục tương ứng, chọn <b>Chỉnh sửa</b> trên từng hồ sơ rồi chọn ảnh.
          </p>
          <div className="row">
            {[
              ['services', 'dịch vụ'],
              ['spas', 'spa'],
              ['staff', 'kỹ thuật viên'],
            ].map(([key, label]) => (
              <button
                type="button"
                className="alt"
                key={key}
                disabled={busy || processing}
                onClick={() => navigate(key)}
              >
                Ảnh {label}
              </button>
            ))}
          </div>
        </article>
        <article>
          <button
            type="button"
            className="alt"
            disabled={busy || processing}
            onClick={() => {
              if (
                confirm(
                  'Đặt lại màu, kiểu chữ, ảnh bìa, logo và nội dung trang chủ? Tên thương hiệu và ảnh hồ sơ vẫn được giữ. Bấm Lưu giao diện để áp dụng.',
                )
              )
                patch(defaultTheme)
            }}
          >
            <RotateCcw size={16} />
            Khôi phục giao diện mặc định
          </button>
        </article>
        <div className="design-actions">
          <button
            type="button"
            aria-label="Xem trước giao diện"
            className="jump alt"
            onClick={() => document.querySelector('.preview-panel').scrollIntoView()}
          >
            <Eye size={18} />
          </button>
          <button disabled={!draft || busy || processing}>
            {busy ? 'Đang lưu…' : 'Lưu giao diện'}
          </button>
          <button
            type="button"
            className="alt"
            disabled={!draft || busy || processing}
            onClick={cancel}
          >
            Hủy thay đổi
          </button>
        </div>
      </form>
      <Preview c={current} theme={theme} />
    </div>
  )
}

function SamplePhoto({ s }) {
  const url = usePhoto(s.image)
  return (
    <div
      style={{
        backgroundImage: 'url("' + (url || shop + 'images/services.webp') + '")',
        backgroundPosition: s.image
          ? 'center'
          : (s.photo % 2 ? '100% ' : '0 ') + (s.photo > 1 ? '99%' : '1%'),
        backgroundSize: s.image ? 'cover' : '201% auto',
      }}
    />
  )
}
