import {TreatmentEditor} from './TreatmentEditor.jsx'
import {PointEditor,Preview} from './Planning.jsx'
import { useRef, useState } from 'react'
import { locationLabel } from '../src/booking.ts'
import { nextId } from './records.js'
import { PhotoInput } from './photos.jsx'
import { serviceRuleDefaults } from '../src/service-rules.ts'
const allWeek = [1, 2, 3, 4, 5, 6, 0]
export function fresh(type, c) {
  const id = nextId(c, type)
  const base = { id, name: '', active: true }
  const area = c.areas.find((x) => x.active)
  const shifts = {
    open: c.open,
    close: c.close,
    phone: '',
    week: allWeek,
    off: [],
    services: c.services.filter((x) => x.active).map((s) => s.id),
  }
  if (type === 'areas') return { ...base, lat: area.lat, lng: area.lng, radius: 10 }
  if (type === 'services')
    return { ...base, steps:[], description: '', minutes: [60], home: [0], spa: [0], homeAvailable: true, spaAvailable: true, photo: 0 }
  if (type === 'spas')
    return { ...base, ...shifts, area: area.id, address: '', rooms: 1, share: 0, prices: [] }
  return {
    ...base,
    ...shifts,
    home: true,
    years: 0,
    bio: '',
    lat: area.lat,
    lng: area.lng,
    share: null,
    areas: [area.id],
    spas: [],
    shifts: [],
  }
}
export function Editor({ rows=[],type, initial, c, locate, save, close, busy, error }) {
  const [v, set] = useState(() => ({
    ...structuredClone(initial),
    ...(type === 'services' ? {
      ...serviceRuleDefaults(initial),
      homeAvailable: initial.homeAvailable !== false,
      spaAvailable: initial.spaAvailable !== false,
    } : {}),
  }))
  const [pinAddress,pin]=useState(null)
  const openJobs=type==='staff'?rows.filter(b=>b.status==='confirmed'&&!b.paidAt&&b.end_at>Date.now()&&(b.techId===v.id||b.groupAssignments?.some(t=>t.techId===v.id))):[]
  const [off, changeOff] = useState('')
  const [processing, process] = useState(false)
  const rulesEdited = useRef(false)
  const patch = (changes) => set((old) => ({ ...old, ...changes }))
  function input(key, title, kind = 'text', props = {}) {
    return (
      <label>
        {title}
        <input
          type={kind}
          value={v[key] ?? ''}
          required
          {...props}
          onChange={(e) => {
            const value = e.target.value
            patch({
              [key]:
                kind === 'number'
                  ? value === ''
                    ? null
                    : +value
                  : value,
              ...(type === 'services' && key === 'name' && !initial.name && !rulesEdited.current
                ? serviceRuleDefaults({ name: value }) : {}),
            })
          }}
        />
      </label>
    )
  }
  const toggle = (key, title) => (
    <label className="check">
      <input
        type="checkbox"
        checked={!!v[key]}
        onChange={(e) => {
          if (key === 'homeAddon' || key === 'homeBody') rulesEdited.current = true
          patch({ [key]: e.target.checked })
        }}
      />
      {title}
    </label>
  )
  function picks(key, title, items) {
    return (
      <fieldset>
        <legend>{title}</legend>
        <div className="row">
          {items.map((x) => (
            <label key={x.id} className="check">
              <input
                type="checkbox"
                checked={v[key].includes(x.id)}
                onChange={(e) =>
                  patch({
                    [key]: e.target.checked ? [...v[key], x.id] : v[key].filter((i) => i !== x.id),
                  })
                }
              />
              {x.name}
              {x.active === false ? ' · Tạm ngừng' : ''}
            </label>
          ))}
          {!items.length && <small>Hãy thêm tiệm trong mục Spa.</small>}
        </div>
      </fieldset>
    )
  }
  const addressKey = type === 'spas' ? 'address' : 'pointAddress'
  const coordinates = (
    <>
      {input(
        addressKey,
        type === 'staff'
          ? 'Địa chỉ xuất phát'
          : type === 'spas'
            ? 'Địa chỉ tiệm'
            : 'Địa chỉ tâm khu vực',
        'text',
        { required: type === 'spas', maxLength: 160 },
      )}
      <small>
        Tra địa chỉ tại Buôn Ma Thuột bằng Photon · OpenStreetMap
      </small>
    </>
  )
  const times = (
    <div className="grid">
      {input('open', 'Bắt đầu', 'time')}
      {input('close', 'Kết thúc', 'time')}
    </div>
  )
  const schedule = v.week && (
    <>
      <h3>Lịch làm việc hằng tuần</h3>
      {times}
      {picks(
        'week',
        'Ngày làm việc',
        allWeek.map((id) => ({ id, name: id ? 'Thứ ' + (id + 1) : 'Chủ nhật' })),
      )}
      <fieldset>
        <legend>Ngày nghỉ</legend>
        <div className="row">
          <input
            type="date"
            aria-label="Ngày nghỉ"
            value={off}
            onChange={(e) => changeOff(e.target.value)}
          />
          <button
            type="button"
            className="alt"
            disabled={!off}
            onClick={() => {
              patch({ off: [...new Set([...v.off, off])].sort() })
              changeOff('')
            }}
          >
            Thêm ngày nghỉ
          </button>
        </div>
        <div className="row">
          {v.off?.map((d) => (
            <button
              key={d}
              type="button"
              className="alt"
              onClick={() => patch({ off: v.off.filter((x) => x !== d) })}
            >
              {d} ×
            </button>
          ))}
        </div>
      </fieldset>
    </>
  )
  const number = (k, t, min = 0, max = 1440) => input(k, t, 'number', { min, max })
  const city = input('city', 'Địa danh hiển thị trên website', 'text', { maxLength: 60 })
  const phone = input('phone', 'Điện thoại liên hệ', 'tel', { required: false, maxLength: 24 })
  const rates = ['minutes', 'home', 'spa']
  return (
    <form
      className="editor"
      onSubmit={async (e) => {
        e.preventDefault()
        if (processing || busy) return
        if(type==='services'){
          if(v.steps?.some(s=>!s.vi.trim())){alert('Hãy nhập nội dung tiếng Việt cho từng bước.');return}
          if(v.minutes.some((n,i)=>i&&n<=v.minutes[i-1])){alert('Thời lượng cần tăng dần và không được trùng.');return}
          const lost=c.spas.flatMap(s=>s.prices??[]).filter(p=>p.service===v.id&&!v.minutes.includes(p.duration))
          if(lost.length&&!confirm('Đổi thời lượng sẽ gỡ '+lost.length+' giá riêng của tiệm cho thời lượng cũ. Tiếp tục?'))return
        }
        if(openJobs.length && (initial.loginEmail!==v.loginEmail || initial.active!==v.active) && !confirm('Có '+openJobs.length+' ca chưa kết thúc. Tiếp tục thay đổi quyền KTV?'))return
        if (
          ['areas', 'spas', 'staff'].includes(type) &&
          pinAddress!==(v[addressKey]??'') && v[addressKey]?.trim() &&
          (v[addressKey] !== initial?.[addressKey] || !Number.isFinite(v.lat))
        ) {
          process(true)
          try {
            const match = await locate(v[addressKey])
            if (confirm('Dùng vị trí ' + match.label + '?'))
              save({ ...v, lat: match.lat, lng: match.lng })
          } catch (e) {
            alert(e.message)
          } finally {
            process(false)
          }
        } else save(v)
      }}
    >
      {type === 'settings' ? (
        <>
          <h2>Thông tin kinh doanh</h2>
          <div className="grid">
            {input('brand', 'Tên thương hiệu')}
            {city}
            {phone}
            {toggle('accepting', 'Mở nhận yêu cầu đặt lịch')}
          </div>
          <h3>Khung giờ nhận lịch</h3>
          {times}
          <div className="grid">
            {number('step', 'Khoảng cách giữa giờ bắt đầu (phút)', 10, 240)}
            {number('days', 'Số ngày mở lịch', 1, 31)}
            {number('homeLead', 'Đặt trước tại nhà (phút)')}
            {number('spaLead', 'Đặt trước tại spa (phút)')}
            {number('travel', 'Dự phòng di chuyển (phút)')}
            {number('setup', 'Dọn phòng tại spa (phút)')}
          </div>
          <h3>Phân chia tiền thu trực tiếp</h3>
          {number('share', 'Tỷ lệ mặc định cho kỹ thuật viên (%)', 0, 100)}
          <small>
            Kỹ thuật viên nhận toàn bộ tip. Tỷ lệ spa được đặt theo từng cơ sở. {v.brand} nhận phần
            còn lại.
          </small>
          {number('returnFee', 'Phí nền tảng khi đặt lại cùng tiệm (%)', 0, 50)}
          <small>
            Khi khách đã thanh toán lần trước và đặt lại tại cùng tiệm, KTV nhận 50% và toàn bộ tip,
            tiệm nhận {50 - (v.returnFee ?? 5)}%. Phí được chốt khi xác nhận đơn, tính trên tiền dịch vụ sau ưu đãi.
          </small>
          <h3>Điều kiện hủy lịch đã xác nhận</h3>
          <div className="grid">
            {number('early', 'Miễn phí nếu còn hơn (phút)', 1)}
            {number('late', 'Hủy sát giờ nếu còn dưới (phút)')}
            {number('fee', 'Phí hủy thông thường (%)', 0, 100)}
            {number('lateFee', 'Phí hủy sát giờ (%)', 0, 100)}
          </div>
          <small>Phí hiển thị để tham khảo và không tự động thu.</small>
        </>
      ) : (
        <>
          <div className="grid">
            {input(
              'name',
              {
                areas: 'Tên khu vực',
                spas: 'Tên spa',
                staff: 'Tên kỹ thuật viên',
                services: 'Tên dịch vụ',
              }[type],
              'text',
              { maxLength: 80 },
            )}
            {toggle('active', 'Đang hoạt động')}
          </div>
          {type === 'areas' && (
            <>
              {city}
              <small>
                Dùng chung cho trang chủ và mọi khu vực. Bạn cũng có thể sửa trong Cấu hình chung.
              </small>
              <p className="note">
                Khách sẽ thấy <b>{locationLabel(v.name.trim(), v.city.trim())}</b> khi chọn khu vực
                này.
              </p>
              <p className="muted">
                Khi đổi địa bàn, hãy kiểm tra cả tọa độ tâm và bán kính phục vụ trên bản đồ.
              </p>
              {coordinates}
              <PointEditor zone v={v} c={c} apply={point=>{pin(v[addressKey]??'');patch(point)}}/>
              {number('radius', 'Bán kính phục vụ (km)', 1, 500)}
            </>
          )}
          {['services', 'staff', 'spas'].includes(type) && (
            <>
              <PhotoInput
                kind={type}
                value={v.image}
                change={(image) => patch({ image })}
                busy={busy || processing}
                processing={process}
              />
              <small>
                Chọn JPG, PNG hoặc WebP tối đa 12 MB. Ảnh sẽ hiển thị công khai khi hồ sơ hoạt động.
              </small>
            </>
          )}
          {type === 'services' && (
            <>
              <fieldset>
                <legend>Hình thức phục vụ</legend>
                {input('category','Danh mục (ví dụ Combo)','text',{required:false,maxLength:60})}
                <div className="row">{toggle('featured','Dịch vụ nổi bật')}{toggle('estimatedDuration','Thời lượng dự kiến')}</div>
                <div className="row">
                  {toggle('homeAvailable', 'Có thể đặt tại nhà')}
                  {toggle('spaAvailable', 'Có thể đặt tại spa')}
                </div>
                <small>Khách chỉ thấy dịch vụ khi chọn hình thức đang được mở.</small>
                <div className="row">
                  {toggle('homeAddon', 'Tại nhà chỉ đặt kèm massage body')}
                  {toggle('homeBody', 'Là massage body để ghép tại nhà')}
                </div>
                <small>Dịch vụ đi kèm được chọn ở bước hoàn tất đặt lịch. Quy tắc này chỉ áp dụng tại nhà.</small>
              </fieldset>
              <label>
                Mô tả
                <textarea
                  rows="3"
                  maxLength={450}
                  value={v.description}
                  onChange={(e) => patch({ description: e.target.value })}
                />
              </label>
              <label>
                Ảnh minh họa khi chưa tải ảnh riêng
                <select value={v.photo} onChange={(e) => patch({ photo: +e.target.value })}>
                  {['Toàn thân', 'Cổ vai gáy', 'Chân', 'Đá nóng'].map((n, i) => (
                    <option key={i} value={i}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>Gói và giá bán (đồng)</legend>
                {v.minutes.map((n, i) => (
                  <div key={i} className="row">
                    {rates.map((k, j) => (
                      <label key={k}>
                        {['Thời lượng (phút)', 'Tại nhà', 'Tại spa'][j]}
                        <input
                          type="number"
                          required={!j || (v.active && v[(j === 1 ? 'home' : 'spa') + 'Available'] !== false)}
                          min={j ? (v.active && v[(j === 1 ? 'home' : 'spa') + 'Available'] !== false ? 1000 : 0) : 10}
                          max={j ? 100000000 : 480}
                          value={v[k][i] || ''}
                          onChange={(e) =>
                            patch({
                              [k]: v[k].map((x, index) => (index === i ? +e.target.value : x)),
                            })
                          }
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      className="red"
                      disabled={v.minutes.length === 1}
                      onClick={() =>
                        patch(
                          Object.fromEntries(
                            rates.map((k) => [k, v[k].filter((_, ix) => ix !== i)]),
                          ),
                        )
                      }
                    >
                      Bỏ gói
                    </button>
                  </div>
                ))}
                <div className="row">
                  <button
                    type="button"
                    className="alt"
                    disabled={v.minutes.length>=20||v.minutes.at(-1)>=480}
                    onClick={() =>
                      patch({
                        minutes: [...v.minutes, Math.min(480,v.minutes.at(-1)+30)],
                        home: [...v.home, 0],
                        spa: [...v.spa, 0],
                      })
                    }
                  >
                    Thêm thời lượng
                  </button>
                </div>
                <small>Nhập thời lượng tăng dần. Dịch vụ đang mở cần có giá cho từng hình thức được chọn. Giá riêng của từng tiệm được quản lý trong mục Spa.</small>
              </fieldset>
              <TreatmentEditor {...{v,c,patch,process}} busy={busy||processing}/>
            </>
          )}
          {type === 'spas' && (
            <>
              <div className="grid">
                <label>
                  Khu vực
                  <select value={v.area} onChange={(e) => patch({ area: +e.target.value })}>
                    {c.areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                {phone}
              </div>
              {coordinates}
              <div className="grid">
                {number('rooms', 'Số phòng phục vụ đồng thời', 1, 100)}
                {number('share', 'Tỷ lệ cho spa (%)', 0, 100)}
                {input('returnTrialStart', 'Ngày bắt đầu thử phí đặt lại trong 30 ngày', 'date', { required: false })}
                <small>Để trống để áp dụng phí đặt lại thường xuyên. Ngoài thời gian thử, đơn dùng tỷ lệ thông thường của tiệm và KTV.</small>
              </div>
            </>
          )}
          {type === 'staff' && (
            <>
              <h3>Tài khoản ứng dụng KTV</h3>
              {openJobs.length>0&&<p role="status">Còn {openJobs.length} ca đã phân. Kiểm tra lịch trước khi đổi quyền.</p>}
              <small>Đổi hoặc xóa email sẽ ngắt kênh thông báo cũ. Bật lại thông báo trên máy được cấp quyền.</small>
              {input('loginEmail', 'Email đăng nhập của KTV', 'email', {
                required: false,
                maxLength: 254,
                autoComplete: 'off',
              })}
              <small>
                Chỉ nhập email đã đối chiếu với nhân viên. Họ dùng email này để đăng ký và xác minh
                tại{' '}
                <a href="/ktv/" target="_blank" rel="noreferrer">
                  ứng dụng KTV
                </a>
                . Xóa email để thu hồi quyền. Tạo hồ sơ mới khi thay người để tách thu nhập và lịch
                cũ.
              </small>
              {toggle('paused', 'Tạm dừng nhận ca mới')}
              <div className="grid">
                {phone}
                {number('years', 'Năm kinh nghiệm', 0, 65)}
                {input('share', 'Tỷ lệ riêng (%)', 'number', {
                  required: false,
                  min: 0,
                  max: 100,
                  placeholder: 'Mặc định ' + c.share + '%',
                })}
                {toggle('home', 'Nhận lịch tại nhà')}
              </div>
              <label>
                Giới thiệu công khai
                <textarea
                  maxLength={300}
                  value={v.bio}
                  onChange={(e) => patch({ bio: e.target.value })}
                />
              </label>
              {picks('areas', 'Khu vực phục vụ', c.areas)}
              {picks('spas', 'Tiệm làm việc', c.spas)}
              <Preview v={v} c={c}/>
              <h3>Điểm xuất phát</h3>
              <PointEditor v={v} c={c} apply={point=>{pin(v[addressKey]??'');patch(point)}}/>
              <small>
                Chỉ quản trị viên thấy tọa độ. Khách được gợi ý theo khoảng cách từ điểm này.
              </small>
              {coordinates}
            </>
          )}
          {['spas', 'staff'].includes(type) && (
            <>
              {picks('services', 'Dịch vụ nhận làm', c.services)}
              {schedule}
            </>
          )}
          {type === 'spas' && (
            <fieldset>
              <legend>Giá riêng của tiệm (đồng)</legend>
              <small>
                Để trống để dùng giá tại spa của từng dịch vụ. Giá riêng sẽ được gỡ nếu bỏ dịch vụ
                hoặc thời lượng đó.
              </small>
              {c.services
                .filter((s) => v.services.includes(s.id) && s.active)
                .map((s) => (
                  <section key={s.id}>
                    <h3>{s.name}</h3>
                    <div className="row">
                      {s.minutes.map((duration, i) => {
                        const match = (p) => p.service === s.id && p.duration === duration
                        return (
                          <label key={duration}>
                            {duration} phút
                            <input
                              type="number"
                              min={1000}
                              max={100000000}
                              placeholder={String(s.spa[i])}
                              value={v.prices?.find(match)?.price ?? ''}
                              onChange={(e) => {
                                const prices = (v.prices ?? []).filter((p) => !match(p))
                                if (e.target.value)
                                  prices.push({ service: s.id, duration, price: +e.target.value })
                                patch({ prices })
                              }}
                            />
                          </label>
                        )
                      })}
                    </div>
                  </section>
                ))}
            </fieldset>
          )}
          {type === 'staff' && (
            <fieldset>
              <legend>Ca riêng theo ngày</legend>
              <small>
                Ca riêng thay giờ tuần trong ngày đó. Có thể thêm nhiều ca. Ngày nghỉ luôn được ưu
                tiên.
              </small>
              {v.shifts.map((s, i) => (
                <div className="row" key={i}>
                  {['day', 'open', 'close'].map((key, j) => (
                    <label key={key}>
                      {['Ngày', 'Từ giờ', 'Đến giờ'][j]}
                      <input
                        required
                        type={j ? 'time' : 'date'}
                        value={s[key]}
                        onChange={(e) =>
                          patch({
                            shifts: v.shifts.map((x, ix) =>
                              ix === i ? { ...x, [key]: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    className="red"
                    onClick={() => patch({ shifts: v.shifts.filter((_, ix) => ix !== i) })}
                  >
                    Bỏ ca
                  </button>
                </div>
              ))}
              <div className="row">
                <button
                  type="button"
                  className="alt"
                  onClick={() =>
                    patch({ shifts: [...v.shifts, { day: '', open: v.open, close: v.close }] })
                  }
                >
                  Thêm ca riêng
                </button>
              </div>
            </fieldset>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button disabled={busy || processing}>Lưu thay đổi</button>
        <button type="button" className="alt" disabled={busy || processing} onClick={close}>
          Hủy sửa
        </button>
      </div>
    </form>
  )
}
