import { useState, useEffect, useRef } from 'react'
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
import {
  titles,
  sections,
  customLogo,
  defaultTheme,
  hexColor,
  textLimits,
  themeVars,
} from '../src/theme.ts'
import { PhotoInput, usePhoto } from './photos.jsx'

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

function Live({ theme, brand, mobile }) {
  const frame = useRef(null),
    box = useRef(null)
  const width = mobile ? 390 : 1366
  const [scale, setScale] = useState(0.3),
    [ready, setReady] = useState(false)
  useEffect(() => {
    const resize = new ResizeObserver(() =>
      setScale(Math.max(0.1, Math.min(1, box.current.clientWidth / width))),
    )
    resize.observe(box.current)
    return () => resize.disconnect()
  }, [width])
  useEffect(() => {
    const onReady = (e) => {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data === 'tn:ready'
      )
        setReady(true)
    }
    window.addEventListener('message', onReady)
    return () => window.removeEventListener('message', onReady)
  }, [])
  useEffect(() => {
    if (ready)
      frame.current.contentWindow.postMessage({ type: 'tn:preview', theme, brand }, location.origin)
  }, [theme, brand, ready])
  return (
    <div ref={box} style={{ height: '60vh', overflow: 'hidden', position: 'relative' }}>
      {!ready && <small>Đang tải trang khách…</small>}
      <iframe
        ref={frame}
        title="Trang khách xem trước"
        src="/?tnPreview=1"
        style={{
          border: 0,
          width,
          maxWidth: 'none',
          height: Math.floor((innerHeight * 0.6) / scale),
          transform: 'scale(' + scale + ')',
          transformOrigin: 'top left',
          display: 'block',
          margin: 'auto',
        }}
      />
    </div>
  )
}
function Preview({ c, theme: t }) {
  const [live, toggle] = useState(
    location.pathname === '/admin' && !!document.querySelector('[data-config]'),
  )
  const logo = usePhoto(customLogo(t.logo))
  const [mobile, device] = useState(innerWidth < 760)
  const spa = c.spas.some(
    (v) =>
      v.active && v.accepting !== false && c.staff.some((k) => k.active && k.spas?.includes(v.id)),
  )
  const active = c.services.filter(
    (s) => s.active && (spa ? s.spaAvailable : s.homeAvailable) !== false,
  )
  const featured = active.filter((s) => s.featured)
  const seen = new Set()
  const unique = featured.filter(
    (s) => s.category !== 'Dịch vụ thêm' && !seen.has(s.category) && seen.add(s.category),
  )
  const services = (
    featured.length ? [...unique, ...featured.filter((s) => !unique.includes(s))] : active
  ).slice(0, featured.length ? t.featuredCount : 8)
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
      <button className="alt" type="button" onClick={() => toggle(!live)}>
        {live ? 'Xem bản tóm tắt' : 'Xem toàn bộ trang khách'}
      </button>
      {live ? (
        <Live theme={t} brand={c.brand} mobile={mobile} />
      ) : (
        <div
          className={'sample' + (mobile ? ' phone' : '')}
          style={{
            ...themeVars(t),
            '--serif': t.font === 'sans' ? 'Vietnam, Arial, sans-serif' : 'Lora, Georgia, serif',
          }}
        >
          <div className="sample-top">
            <img src={logo || '/tn-logo.png'} alt="" />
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
                objectPosition: t.hero
                  ? t.focus + '% ' + t.focusY + '%'
                  : mobile
                    ? '69% center'
                    : 'center',
              }}
            />
            <div>
              {t.locationVisible && <p>{t.locationTitle || c.city.split(',')[0]}</p>}
              <strong>
                {t.headline}
                {t.emphasis && <em>{t.emphasis}</em>}
              </strong>
              {(t.intro || t.note) && <p>{[t.intro, t.note].filter(Boolean).join(' · ')}</p>}
              <b className="sample-cta">{t.ctaTitle} →</b>
              <div className="sample-switch">
                <b>
                  {spa ? (
                    <>
                      <Store /> Tại spa
                    </>
                  ) : (
                    <>
                      <House /> Tại nhà
                    </>
                  )}
                </b>
                <span>
                  {spa ? (
                    <>
                      <House /> Tại nhà
                    </>
                  ) : (
                    <>
                      <Store /> Tại spa
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>
          <div className="sample-search">
            <span>Dịch vụ</span>
            <span>Khu vực</span>
            <span>Thời gian</span>
            <b>
              <Search /> {t.finderTitle}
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
            <div className="sample-benefits">
              {t.choiceTitle} · {t.estimateTitle} · {t.cancelTitle}
            </div>
          )}
        </div>
      )}
      <small>Minh họa trang chủ. Chỉ hiển thị cho khách sau khi bạn lưu.</small>
      <a href="/" target="_blank" rel="noreferrer">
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
        required={key === 'headline' || (key.endsWith('Title') && key !== 'locationTitle')}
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
          if (!busy && !processing && draft)
            save({ appearanceOnly: true, version: current.version, brand: current.brand, theme })
        }}
      >
        <article>
          <h2>Thương hiệu</h2>
          <small>
            Logo này dùng ở trang khách. Biểu tượng cài trên điện thoại được lưu riêng. Gỡ logo để
            dùng lại logo TN gốc.
          </small>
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
          {theme.hero && (
            <label>
              Vị trí dọc của ảnh bìa · {theme.focusY}%
              <input
                type="range"
                min="0"
                max="100"
                value={theme.focusY}
                onChange={(e) => patch({ focusY: +e.target.value })}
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
            <select
              aria-label="Kiểu chữ tiêu đề"
              value={theme.font}
              onChange={(e) => patch({ font: e.target.value })}
            >
              <option value="serif">Lora · Thanh lịch</option>
              <option value="sans">Be Vietnam Pro · Hiện đại</option>
            </select>
          </label>
        </article>
        <article>
          <h2>Nội dung trang chủ</h2>
          {text('ctaTitle', 'Nút đặt lịch')}
          {text('finderTitle', 'Nút tìm giờ')}
          {text('allTitle', 'Nút mở danh mục')}
          <label>
            Số dịch vụ nổi bật ban đầu
            <select
              value={theme.featuredCount}
              onChange={(e) => patch({ featuredCount: +e.target.value })}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          {text('locationTitle', 'Địa danh (trống để dùng thành phố)')}
          {text('headline', 'Tiêu đề chính')}
          {text('emphasis', 'Dòng nhấn')}
          {text('intro', 'Lời giới thiệu')}
          <small>
            Địa danh “{c.city.split(',')[0]}” nằm phía trên tiêu đề. Để trống nếu không cần lời giới
            thiệu.
          </small>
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
          <h2>Các khu vực trên trang khách</h2>
          <p>
            Đổi tên và chọn khu vực hiển thị. Nội dung phụ thuộc dữ liệu đang mở và tài khoản khách.
          </p>
          {sections.map((k) => (
            <div key={k}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={theme[k + 'Visible']}
                  onChange={(e) => patch({ [k + 'Visible']: e.target.checked })}
                />
                Hiện {titles[k]}
              </label>
              {k !== 'location' && text(k + 'Title', 'Nhãn · ' + titles[k])}
            </div>
          ))}
          <h2>Dải tiện ích</h2>
          {['choice', 'estimate', 'cancel'].map((k) => (
            <div key={k}>{text(k + 'Title', titles[k])}</div>
          ))}
        </article>
        <article>
          <h2>Lịch sử giao diện</h2>
          <small>Giữ 8 bản trước. Khôi phục sẽ thay thế bản nháp và xuất bản ngay.</small>
          {c.appearanceHistory?.map((v) => (
            <div key={v.version}>
              <p>
                {v.brand} · {v.theme.headline} · trước {new Date(v.at).toLocaleString('vi-VN')}
              </p>
              <button
                className="alt"
                type="button"
                disabled={busy || processing}
                onClick={() => {
                  if (confirm('Xuất bản lại giao diện phiên bản ' + v.version + '?'))
                    save({ appearanceOnly: true, version: c.version, restoreVersion: v.version })
                }}
              >
                Khôi phục bản {v.version}
              </button>
            </div>
          ))}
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
  const url =
    usePhoto(s.image) || (s.id >= 5 && s.id <= 40 ? '/images/tn-services/' + s.id + '.jpg' : '')
  return (
    <div
      style={{
        backgroundImage: 'url("' + (url || '/images/services.webp') + '")',
        backgroundPosition: url
          ? 'center'
          : (s.photo % 2 ? '100% ' : '0 ') + (s.photo > 1 ? '99%' : '1%'),
        backgroundSize: url ? 'cover' : '201% auto',
      }}
    />
  )
}
