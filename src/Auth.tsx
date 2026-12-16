import { t } from './i18n'
import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, ShieldCheck } from 'lucide-react'
import { api, type Session } from './api'
import { catalog } from './booking'

export function Auth({ done }: { done: (session: Session) => void }) {
  const [id, setId] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const issuer = encodeURIComponent(catalog.brand.replaceAll(':', '-'))
  const uri =
    'otpauth://totp/' +
    issuer +
    ':' +
    id +
    '?issuer=' +
    issuer +
    '&secret=' +
    secret +
    '&algorithm=SHA1&digits=6&period=30'
  async function run(register: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (register) {
        const result = await api<{ id: string; secret: string }>('/register', null, {})
        setId(result.id)
        setSecret(result.secret)
        setCode('')
        setCopied(false)
      } else {
        const session = await api<Session>('/verify', null, { id, code })
        done(session)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="entry"
      onSubmit={(e) => {
        e.preventDefault()
        void run(false)
      }}
    >
      {secret ? (
        <section className="enroll">
          <h3>{t("Kết nối Authenticator")}</h3>
          <p>
            {t("Mở Google Authenticator hoặc Microsoft Authenticator, thêm tài khoản rồi quét mã này trong 10 phút.")}
          </p>
          <QRCodeSVG
            className="qr"
            size={180}
            value={uri}
            title={t("Mã QR thiết lập Authenticator")}
            marginSize={3}
          />
          <details>
            <summary>{t("Đang dùng cùng điện thoại?")}</summary>
            <p>
              {t("Trong ứng dụng, chọn nhập khóa thiết lập, dùng mã tài khoản bên dưới làm tên và chọn loại theo thời gian.")}
            </p>
            <code>{secret}</code>
            <button
              type="button"
              className="link"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(secret)
                  setCopied(true)
                } catch {
                  setError(t('Hãy chọn và sao chép khóa thủ công.'))
                }
              }}
            >
              <Copy />
              {copied ? t('Đã sao chép') : t('Sao chép khóa')}
            </button>
          </details>
          <p className="muted">
            {t("Giữ kín QR và khóa thiết lập. Lưu mã tài khoản trong ứng dụng để đăng nhập lại.")}
          </p>
        </section>
      ) : (
        <>
          <div className="notice">
            <ShieldCheck />
            {t("Dùng mã 6 số trong ứng dụng Authenticator để gửi yêu cầu và xem lịch của bạn.")}
          </div>
          <button
            type="button"
            disabled={busy}
            className="outline create-account"
            onClick={() => run(true)}
          >
            {t("Lần đầu? Tạo tài khoản")}
          </button>
          <h3>{t("Đã có tài khoản")}</h3>
        </>
      )}
      <label>
        {t("Mã tài khoản")} {catalog.brand}
        <input
          required
          readOnly={!!secret}
          autoComplete="username"
          placeholder={t("16 ký tự trong Authenticator")}
          value={id}
          onChange={(e) => setId(e.target.value.replace(/[\s-]/g, '').toUpperCase().slice(0, 16))}
          pattern="[A-F0-9]{16}"
        />
      </label>
      <label>
        {t("Mã OTP")}
        <input
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          className="otp"
          pattern="[0-9]{6}"
          placeholder="000000"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
      </label>
      {error && (
        <p role="alert" className="warning">
          {t(error)}
        </p>
      )}
      <button className="primary full" disabled={busy}>
        {busy ? t('Đang xử lý…') : secret ? t('Xác thực tài khoản') : t('Đăng nhập')}
      </button>
      {secret && (
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => {
            setSecret('')
            setId('')
            setCode('')
            setError('')
          }}
        >
          {t("Quay về đăng nhập")}
        </button>
      )}
    </form>
  )
}
