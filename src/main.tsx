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
import './style.css'
import './responsive.css'
import './checkout.css'

const root = createRoot(document.getElementById('root')!)
async function start() {
  try {
    const data = await api<Catalog>('/catalog', null)
    install(data)
    document.title = data.brand + ' — Đặt massage tại nhà và tại spa'
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  } catch {
    root.render(
      <div className="empty">
        <h2>Chưa tải được bảng dịch vụ</h2>
        <p>Vui lòng kiểm tra kết nối.</p>
        <button className="primary" onClick={start}>
          Thử lại
        </button>
      </div>,
    )
  }
}
void start()
