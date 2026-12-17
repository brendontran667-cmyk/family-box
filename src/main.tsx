import { t,language } from './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource-variable/lora/wght.css'
import '@fontsource-variable/lora/wght-italic.css'
import { api } from './api'
import { displayServices,install, type Catalog } from './booking'
import App from './App'
import { defaultTheme } from './theme'
import './style.css'
import './responsive.css'
import './checkout.css'
import './appearance.css'
import './email.css'
import './home.css'
import './highlands.css'
import './motion.css'
import { setupEmail } from './email'

import { startPhone } from './Phone'
const preview=window.parent!==window&&location.search==='?tnPreview=1'
if(!preview)startPhone()
const root = createRoot(document.getElementById('root')!)
async function start() {
  root.render(<p className="empty" role="status">{t("Đang tải dịch vụ và lịch hẹn…")}</p>)
  try {
    const data = await api<Catalog>('/catalog', null)
    data.theme = { ...defaultTheme, ...data.theme }
    if (data.firebase) await setupEmail(data.firebase,preview?'tn-preview':undefined).authStateReady()
    install(data)
    displayServices(language)
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  } catch {
    root.render(
      <div className="empty">
        <h2>{t("Chưa tải được bảng dịch vụ")}</h2>
        <p>{t("Vui lòng kiểm tra kết nối.")}</p>
        <button className="primary" onClick={start}>
          {t("Thử lại")}
        </button>
      </div>,
    )
  }
}
void start()
