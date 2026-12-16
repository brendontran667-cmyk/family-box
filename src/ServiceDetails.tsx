import { t } from './i18n'
import { ServiceImage } from './Media'
import { money, price, services, type Search } from './booking'
import './service-details.css'

const steps: Record<number, string[]> = {
  10: ['Làm móng tay', 'Làm móng chân'],
  14: ['Gội dưỡng sinh vai gáy', 'Massage mặt', 'Đắp mặt nạ'],
  15: ['Gội dưỡng sinh vai gáy', 'Massage mặt', 'Đắp mặt nạ', 'Massage tay và chân'],
  16: ['Gội dưỡng sinh vai gáy', 'Massage mặt', 'Đắp mặt nạ', 'Massage tay, chân và lưng', 'Massage đá nóng', 'Ngâm chân thảo dược'],
  20: ['Massage vai gáy', 'Massage lưng'],
  24: ['Massage body trị liệu', 'Đắp thuốc'],
  35: ['Massage chân', 'Ngâm chân thảo dược'],
  36: ['Ngâm chân thảo dược', 'Massage chân', 'Massage đá nóng Thụy Điển'],
  37: ['Massage chân khi nằm úp', 'Massage chân khi nằm ngửa', 'Massage đá nóng Thụy Điển', 'Đắp thuốc vùng bắp chân và làm ấm chân', 'Ngâm chân thảo dược'],
  38: ['Chà hồng gót chân', 'Massage chân bằng đá nóng Thụy Điển'],
  39: ['Đả huyệt body khô', 'Massage lưng', 'Massage cổ vai gáy', 'Massage chân khi nằm úp', 'Massage đá nóng Thụy Điển toàn thân', 'Massage chân khi nằm ngửa', 'Massage tay', 'Đi cốc ngải phù dương chân', 'Liệu pháp mộc ấn ma', 'Ngâm chân thảo dược', 'Tẩy tế bào chết chân và dưỡng gót chân'],
  40: ['Massage lưng và eo', 'Massage hai tay', 'Massage hai chân khi nằm úp và nằm ngửa', 'Massage cổ vai gáy khi nằm úp', 'Cạo gió vùng cổ vai gáy', 'Massage body bằng đá nóng Thụy Điển', 'Massage chân ấn thư giãn', 'Liệu pháp mộc ấn ma', 'Chải lược vùng đầu', 'Khai huyệt vùng trán và đầu', 'Cạo ngọc cứu đôi vùng đầu', 'Tẩy trang', 'Rửa mặt', 'Tẩy tế bào chết mặt', 'Massage mặt', 'Đắp mặt nạ', 'Gội đầu hai lần bằng dầu gội thảo dược hoặc keratin phục hồi tóc', 'Massage và ấn huyệt vùng đầu', 'Đắp mặt thảo dược', 'Xả dưỡng tóc phục hồi', 'Xịt dưỡng tóc', 'Xịt kích mọc tóc', 'Sấy và tạo kiểu tóc', 'Ngâm chân thảo dược'],
}

export function ServiceDetails({ value, book }: { value: Search; book: () => void }) {
  const item = services[value.service]
  const contents = steps[value.service]
  return <article className="service-details">
    <ServiceImage id={value.service} />
    <small>{t(item.category)}</small>
    <h3>{t(item.name)}</h3>
    <dl>
      <div><dt>{item.estimatedDuration ? t('Thời lượng dự kiến') : t('Thời lượng')}</dt><dd>{value.duration} {t("phút")}</dd></div>
      <div><dt>{t("Giá")} {value.mode === 'home' ? t('tại nhà') : t('tại spa')}</dt><dd>{money(price(value.service, value.mode, value.duration, value.spaId))}{item.unit && ' / ' + t(item.unit)}</dd></div>
    </dl>
    <h4>{contents ? t('Các bước trong liệu trình') : t('Nội dung dịch vụ')}</h4>
    {contents ? <ol>{contents.map(step => <li key={step}>{t(step)}</li>)}</ol> : <p>{t(item.description || item.name)}</p>}
    <div className="detail-action"><button className="primary" onClick={book}>{t("Chọn giờ đặt lịch")}</button></div>
  </article>
}
