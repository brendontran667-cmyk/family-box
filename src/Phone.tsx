import { t } from './i18n'
import { useEffect, useState } from 'react'
import { Bell, Smartphone } from 'lucide-react'
import { getApps, initializeApp } from 'firebase/app'
import { deleteToken, getMessaging, getToken } from 'firebase/messaging'
type FirebaseConfig = { apiKey: string; authDomain: string; projectId: string; appId: string; messagingSenderId: string }
type Call = (body?: object) => Promise<{ firebaseConfig?: FirebaseConfig; active?: boolean }>
type Install = Event & { prompt: () => Promise<void> }
let promptInstall: Install | undefined
let messagingRegistration: Promise<ServiceWorkerRegistration> | undefined
const messagingApp = (config: FirebaseConfig) => {
  const name = 'tn-spa-push'
  return getApps().find((app) => app.name === name) ?? initializeApp(config, name)
}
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

function waitForMessagingWorker(reg: ServiceWorkerRegistration) {
  if (reg.active?.state === 'activated') return Promise.resolve(reg)
  const worker = reg.active || reg.installing || reg.waiting
  if (!worker) return Promise.reject(Error(t('Không khởi động được dịch vụ thông báo.')))
  return new Promise<ServiceWorkerRegistration>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timeout)
      worker.removeEventListener('statechange', check)
      if (error) reject(error)
      else resolve(reg)
    }
    const check = () => {
      if (worker.state === 'activated') finish()
      else if (worker.state === 'redundant') finish(Error(t('Dịch vụ thông báo đã dừng.')))
    }
    const timeout = setTimeout(() => finish(Error(t('Dịch vụ thông báo phản hồi quá chậm.'))), 20000)
    worker.addEventListener('statechange', check)
    check()
  })
}

function messagingWorker() {
  if (!messagingRegistration) {
    messagingRegistration = navigator.serviceWorker
      .register('/firebase-messaging-sw.js', {
        scope: '/firebase-cloud-messaging-push-scope/',
        updateViaCache: 'none',
      })
      .then(waitForMessagingWorker)
      .catch(() => {
        messagingRegistration = undefined
        throw Error(t('Không khởi động được dịch vụ thông báo. Hãy kiểm tra mạng và thử lại.'))
      })
  }
  return messagingRegistration
}

async function deviceToken(config: FirebaseConfig) {
  const worker = await messagingWorker()
  try {
    return await getToken(getMessaging(messagingApp(config)), { serviceWorkerRegistration: worker })
  } catch {
    throw Error(t('Trình duyệt chưa đăng ký được thông báo. Hãy kiểm tra quyền thông báo, mạng và thử lại.'))
  }
}

function pushMessage(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (/load failed|failed to fetch|networkerror/i.test(message))
    return t('Không kết nối được máy chủ thông báo. Hãy kiểm tra mạng và thử lại.')
  return message || t('Không thể cập nhật thông báo. Vui lòng thử lại.')
}

export function startPhone(admin = false) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptInstall = e as Install
    window.dispatchEvent(new Event('install-ready'))
  })
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register(admin ? '/admin-sw.js' : './sw.js', { ...(admin ? { scope: '/admin' } : {}), updateViaCache: 'none' })
    .catch(() => {})
}
export async function stopPhone(call: Call) {
  const { firebaseConfig } = await call()
  if (!firebaseConfig) return
  const worker = await messagingWorker()
  if (!(await worker.pushManager.getSubscription())) return
  const messaging = getMessaging(messagingApp(firebaseConfig))
  const token = await deviceToken(firebaseConfig)
  await call({ action: 'disable', token })
  await deleteToken(messaging)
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
  const [config, configure] = useState<FirebaseConfig | null>(null)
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
      const { firebaseConfig } = await call()
      if (!firebaseConfig?.messagingSenderId) throw Error(t('Firebase Messaging chưa được cấu hình.'))
      if (!current) return
      configure(firebaseConfig)
      // Prepare the worker before the user taps the permission button.
      void messagingWorker().catch(() => {})
      if (Notification.permission === 'granted') {
        try {
          const worker = await messagingWorker()
          if (!(await worker.pushManager.getSubscription())) return
          const token = await deviceToken(firebaseConfig)
          const result = await call({ action: 'status', token })
          if (current) setActive(!!result.active)
        } catch {
          if (current) say(t('Chưa kiểm tra được trạng thái trên máy này. Bạn có thể thử bật lại.'))
        }
      }
    }
    init().catch((e) => {
      if (current) say(pushMessage(e))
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
          say(t('Chưa có quyền thông báo trên thiết bị này.'))
          return
        }
      }
      if (action === 'disable') {
        await stopPhone(call)
        setActive(false)
        say(t('Đã tắt trên thiết bị này.'))
        return
      }
      if (!config) throw Error(t('Chưa kết nối được Firebase Messaging.'))
      const token = await deviceToken(config)
      const result = await call({ action, token })
      setActive(!!result.active)
      say(
        action === 'test'
          ? t('Đã gửi thử. Hãy kiểm tra trung tâm thông báo.')
          : t('Đã bật trên thiết bị này.'),
      )
    } catch (e) {
      say(pushMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="phone-options">
      <div role="status"><b>{team?'TN KTV':admin?t('Quản trị'):t('Khách hàng')}</b>
        <p>{standalone()?t('Đang chạy từ màn hình chính'):installed?t('Đã cài. Mở lại bằng biểu tượng trên màn hình chính.'):t('Đang mở trong trình duyệt')}</p>
      </div>
      {!installed && (
        <div>
          <h3>
            <Smartphone size={20} /> {t("Cài lên màn hình chính")}
          </h3>
          <p>
            {apple
              ? t('Mở bằng Safari, chọn Chia sẻ → Thêm vào Màn hình chính → Thêm. Mở từ biểu tượng vừa tạo để bật thông báo.')
              : t('Trong Chrome, mở menu ⋮ rồi chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.')}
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
              {t("Cài ứng dụng")}
            </button>
          )}
        </div>
      )}
      <div>
        <h3>
          <Bell size={20} /> {active ? t('Đã bật thông báo') : t('Thông báo lịch hẹn')}
        </h3>
        <p>
          {team
            ? t('Nhận ca được phân, thay đổi và lời nhắc trước giờ hẹn.')
            : admin
              ? t('Nhận tin khi khách đặt, đổi hoặc hủy lịch.')
              : t('Nhận tin khi spa xử lý yêu cầu, đổi giờ, hủy lịch hoặc ghi thu.')}{' '}
          {t("Chỉ bật trên thiết bị cá nhân. Khi bật, ứng dụng lưu mã nhận tin của trình duyệt trong Firestore. Bạn có thể tắt tại đây hoặc đăng xuất.")}
        </p>
        {iosBrowser() ? (
          <small>{t("Cần iOS hoặc iPadOS 16.4 trở lên và mở từ màn hình chính.")}</small>
        ) : !canPush() ? (
          <small>
            {t("Trình duyệt này chưa hỗ trợ. Hãy mở bằng Chrome hoặc Safari trên điện thoại.")}
          </small>
        ) : !call ? (
          <button className="phone-action" onClick={login}>
            {t("Đăng nhập để bật thông báo")}
          </button>
        ) : denied ? (
          <p>{t("Hãy cho phép thông báo trong cài đặt ứng dụng hoặc trình duyệt rồi mở lại.")}</p>
        ) : config ? (
          <div className="phone-buttons">
            <button
              className="phone-action"
              disabled={busy}
              onClick={() => perform(active ? 'test' : 'enable')}
            >
              {active ? t('Gửi thông báo thử') : t('Bật thông báo')}
            </button>
            {active && (
              <button
                className="phone-action secondary"
                disabled={busy}
                onClick={() => perform('disable')}
              >
                {t("Tắt trên máy này")}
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
            {t("Thử lại")}
          </button>
        ) : (
          <small>{t("Đang kết nối…")}</small>
        )}
        {hint && <p role="status">{hint}</p>}
      </div>
    </section>
  )
}
