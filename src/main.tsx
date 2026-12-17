import { t } from './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource-variable/lora/wght.css'
import '@fontsource-variable/lora/wght-italic.css'
import { api } from './api'
import { install, type Catalog } from './booking'
import App from './App'
import { defaultTheme, themeVars, customLogo } from './theme'
import { imageUrl } from './Media'
import './style.css'
import './responsive.css'
import './checkout.css'
import './appearance.css'
import './email.css'
import './home.css'
import './highlands.css'
import { setupEmail } from './email'

import { startPhone } from './Phone'
startPhone()
const root = createRoot(document.getElementById('root')!)
async function start() {
  root.render(<p className="empty" role="status">{t("Đang tải dịch vụ và lịch hẹn…")}</p>)
  try {
    const data = await api<Catalog>('/catalog', null)
    data.theme = { ...defaultTheme, ...data.theme }
    if (data.firebase) await setupEmail(data.firebase).authStateReady()
    install(data)
    const { theme } = data
    for (const [key, value] of Object.entries(themeVars(theme)))
      document.documentElement.style.setProperty(key, value)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.primary)
    const logo = imageUrl(customLogo(theme.logo))
    if (logo) document.querySelector('link[rel="icon"]')?.setAttribute('href', logo)
    const hero = imageUrl(theme.hero)
    if (hero) {
      const preload = new Image()
      preload.onload = () => {
        document.documentElement.style.setProperty('--hero-image', 'url("' + hero + '")')
        document.documentElement.classList.add('custom-cover')
      }
      preload.src = hero
    }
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
