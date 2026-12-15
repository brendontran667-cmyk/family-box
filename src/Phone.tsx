import { useEffect, useState } from 'react'
import { Bell, Smartphone } from 'lucide-react'
type Call = (body?: object) => Promise<{ publicKey?: string; active?: boolean }>
type Install = Event & { prompt: () => Promise<void> }
let promptInstall: Install | undefined
let registration: Promise<ServiceWorkerRegistration | null> | undefined
const standalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone
const apple =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const iosBrowser = () => apple && !standalone()
const canPush = () =>
  !!(
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )

export function startPhone(admin = false) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptInstall = e as Install
    window.dispatchEvent(new Event('install-ready'))
  })
  if (!('serviceWorker' in navigator)) return
  registration = navigator.serviceWorker
    .register(admin ? '/admin-sw.js' : './sw.js', { updateViaCache: 'none' })
    .then(async (reg) => {
      if (reg.active) return reg
      const worker = reg.installing || reg.waiting
      if (!worker) return null
      return new Promise<ServiceWorkerRegistration | null>((resolve) => {
        const check = () => {
          if (!['activated', 'redundant'].includes(worker.state)) return
          worker.removeEventListener('statechange', check)
          resolve(reg.active ? reg : null)
        }
        worker.addEventListener('statechange', check)
        check()
      })
    })
    .catch(() => null)
}
export async function stopPhone(call: Call) {
  const reg = await registration
  const sub = await reg?.pushManager?.getSubscription()
  if (!sub) return
  const data = sub.toJSON()
  await sub.unsubscribe()
  await call({ action: 'disable', subscription: data })
}

export function Phone({
  call,
  team = false,
  admin = false,
  login,
}: {
  call?: Call
  team?: boolean
  admin?: boolean
  login?: () => void
}) {
  const [installed, setInstalled] = useState(standalone)
  const [install, offer] = useState(() => !!promptInstall)
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState(false)
  const [hint, say] = useState('')
  const [key, configure] = useState('')
  const [denied, block] = useState(canPush() && Notification.permission === 'denied')
  const [retry, refresh] = useState(0)
  useEffect(() => {
    const ready = () => offer(true),
      added = () => {
        promptInstall = undefined
        setInstalled(true)
        offer(false)
      }
    window.addEventListener('install-ready', ready)
    window.addEventListener('appinstalled', added)
    return () => {
      window.removeEventListener('install-ready', ready)
      window.removeEventListener('appinstalled', added)
    }
  }, [])
  useEffect(() => {
    if (!call || !canPush() || iosBrowser() || denied) return
    let current = true
    const init = async () => {
      const reg = await registration
      if (!reg) throw Error('Chưa khởi động được thông báo. Hãy tải lại.')
      const { publicKey } = await call()
      if (!publicKey) throw Error('Chưa kết nối được dịch vụ thông báo.')
      const sub = await reg.pushManager.getSubscription()
      const enabled = sub && (await call({ action: 'status', subscription: sub.toJSON() })).active
      if (current) {
        configure(publicKey)
        setActive(!!enabled)
      }
    }
    init().catch((e) => {
      if (current) say(e.message)
    })
    return () => {
      current = false
    }
  }, [!!call, retry, denied])
  async function perform(action: 'enable' | 'test' | 'disable') {
    if (!call || busy) return
    setBusy(true)
    say('')
    try {
      if (action === 'enable') {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') {
          block(permission === 'denied')
          say('Chưa có quyền thông báo trên thiết bị này.')
          return
        }
      }
      const reg = await registration
      if (!reg) throw Error('Chưa có kết nối, hãy thử lại.')
      if (action === 'disable') {
        await stopPhone(call)
        setActive(false)
        say('Đã tắt trên thiết bị này.')
        return
      }
      let sub = await reg.pushManager.getSubscription()
      if (action === 'enable') {
        if (sub) await sub.unsubscribe()
        const raw = Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
          c.charCodeAt(0),
        )
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw })
      }
      if (!sub) {
        setActive(false)
        throw Error('Hãy bật lại thông báo.')
      }
      const result = await call({ action, subscription: sub.toJSON() })
      setActive(!!result.active)
      say(
        action === 'test'
          ? 'Đã gửi thử. Hãy kiểm tra trung tâm thông báo.'
          : 'Đã bật trên thiết bị này.',
      )
    } catch (e) {
      if (action === 'disable') setActive(false)
      say(
        e instanceof DOMException
          ? 'Không thể đăng ký. Hãy kiểm tra quyền thông báo và kết nối.'
          : (e as Error).message,
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="phone-options">
      {!installed && (
        <div>
          <h3>
            <Smartphone size={20} /> Cài lên màn hình chính
          </h3>
          <p>
            {apple
              ? 'Mở bằng Safari, chọn Chia sẻ → Thêm vào Màn hình chính → Thêm. Mở từ biểu tượng vừa tạo để bật thông báo.'
              : 'Trong Chrome, mở menu ⋮ rồi chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.'}
          </p>
          {install && (
            <button
              className="phone-action"
              onClick={async () => {
                await promptInstall?.prompt()
                promptInstall = undefined
                offer(false)
              }}
            >
              Cài ứng dụng
            </button>
          )}
        </div>
      )}
      <div>
        <h3>
          <Bell size={20} /> {active ? 'Đã bật thông báo' : 'Thông báo lịch hẹn'}
        </h3>
        <p>
          {team
            ? 'Nhận ca được phân, thay đổi và lời nhắc trước giờ hẹn.'
            : admin
              ? 'Nhận tin khi khách đặt, đổi hoặc hủy lịch.'
              : 'Nhận tin khi spa xử lý yêu cầu, đổi giờ, hủy lịch hoặc ghi thu.'}{' '}
          Chỉ bật trên thiết bị cá nhân. Khi bật, ứng dụng lưu mã nhận tin của trình duyệt trong
          Firestore. Bạn có thể tắt tại đây hoặc đăng xuất.
        </p>
        {iosBrowser() ? (
          <small>Cần iOS hoặc iPadOS 16.4 trở lên và mở từ màn hình chính.</small>
        ) : !canPush() ? (
          <small>
            Trình duyệt này chưa hỗ trợ. Hãy mở bằng Chrome hoặc Safari trên điện thoại.
          </small>
        ) : !call ? (
          <button className="phone-action" onClick={login}>
            Đăng nhập để bật thông báo
          </button>
        ) : denied ? (
          <p>Hãy cho phép thông báo trong cài đặt ứng dụng hoặc trình duyệt rồi mở lại.</p>
        ) : key ? (
          <div className="phone-buttons">
            <button
              className="phone-action"
              disabled={busy}
              onClick={() => perform(active ? 'test' : 'enable')}
            >
              {active ? 'Gửi thông báo thử' : 'Bật thông báo'}
            </button>
            {active && (
              <button
                className="phone-action secondary"
                disabled={busy}
                onClick={() => perform('disable')}
              >
                Tắt trên máy này
              </button>
            )}
          </div>
        ) : hint ? (
          <button
            className="phone-action"
            onClick={() => {
              say('')
              refresh((n) => n + 1)
            }}
          >
            Thử lại
          </button>
        ) : (
          <small>Đang kết nối…</small>
        )}
        {hint && <p role="status">{hint}</p>}
      </div>
    </section>
  )
}
