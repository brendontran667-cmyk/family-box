import { t } from './i18n'
import { useState, useEffect } from 'react'
import { MailCheck, Eye, EyeOff } from 'lucide-react'
import {
  createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth'
import { emailAuth, emailError, rememberDevice, signOutEmail } from './email'

type Stage = 'login' | 'register' | 'forgot' | 'verify'
export function EmailForm({
  done,
  team = false,
  partner = false,
  admin = false,
}: {
  done: (user: User) => Promise<void>
  team?: boolean
  partner?: boolean
  admin?: boolean
}) {
  const auth = emailAuth()
  const [email, address] = useState(auth.currentUser?.email ?? '')
  const [remember, setRemember] = useState(true)
  const [pass, password] = useState('')
  const [stage, go] = useState<Stage>(
    auth.currentUser && !auth.currentUser.emailVerified ? 'verify' : 'login',
  )
  const [visible, reveal] = useState(false)
  const [error, fail] = useState('')
  const [message, note] = useState('')
  const [busy, lock] = useState(false)
  const [seconds, wait] = useState(0)
  useEffect(() => {
    if (!seconds) return
    const timer = setTimeout(() => wait(seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])
  function change(next: Stage) {
    fail('')
    note('')
    password('')
    reveal(false)
    go(next)
  }
  async function send(user: User) {
    await sendEmailVerification(user)
    wait(60)
    note(t('Đã gửi thư xác nhận. Nếu chưa thấy, hãy kiểm tra thư rác.'))
  }
  async function run(action: Stage | 'google' | 'resend' | 'back') {
    if (busy) return
    lock(true)
    fail('')
    note('')
    try {
      if (action === 'back') {
        await signOutEmail()
        change('login')
        return
      }
      if (action === 'forgot') {
        try {
          await sendPasswordResetEmail(auth, email.trim())
        } catch (e) {
          if ((e as { code?: string }).code !== 'auth/user-not-found') throw e
        }
        change('login')
        note(t('Nếu email đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.'))
        return
      }
      let user = auth.currentUser
      if(action==='google'){
        await rememberDevice(remember)
        user=(await signInWithPopup(auth,new GoogleAuthProvider())).user
        if(!user.emailVerified){await signOutEmail();throw Error('Google chưa xác minh email.')}
      }
      if (action === 'login' || action === 'register') {
        await rememberDevice(remember)
        const method =
          action === 'register' ? createUserWithEmailAndPassword : signInWithEmailAndPassword
        user = (await method(auth, email.trim(), pass)).user
        password('')
        reveal(false)
        if (!user.emailVerified) {
          address(user.email ?? email)
          go('verify')
          if (action === 'register') await send(user)
          return
        }
      }
      if (!user) {
        change('login')
        throw new Error(t('Hãy đăng nhập lại để tiếp tục.'))
      }
      if (action === 'resend') {
        await send(user)
        return
      }
      if (action === 'verify') {
        await user.reload()
        if (!user.emailVerified)
          throw new Error(t('Chưa thấy xác nhận. Hãy mở liên kết trong thư rồi thử lại.'))
        await user.getIdToken(true)
      }
      try {
        await done(user)
      } catch (e) {
        await signOutEmail()
        change('login')
        throw e
      }
    } catch (e) {
      fail(emailError(e))
    } finally {
      lock(false)
    }
  }
  const register = stage === 'register',
    forgot = stage === 'forgot',
    verify = stage === 'verify'
  const link = (text: string, onClick: () => void, disabled = false) => (
    <button type="button" className="link" disabled={disabled || busy} onClick={onClick}>
      {text}
    </button>
  )
  return (
    <form
      className="entry mail-form"
      onSubmit={(e) => {
        e.preventDefault()
        void run(stage)
      }}
    >
      {verify ? (
        <section className="mail-confirm">
          <MailCheck size={34} />
          <h3>{t("Xác nhận email")}</h3>
          <p>
            {t("Mở liên kết trong thư gửi tới")} <b>{email}</b>{t(", rồi quay lại đây để tiếp tục.")}
          </p>
        </section>
      ) : (
        <>
          {register ? (
            <>
              <h3>{t("Tạo tài khoản")}</h3>
              <p>{t("Chúng tôi sẽ gửi liên kết xác nhận đến email của bạn.")}</p>
            </>
          ) : forgot ? (
            <>
              <h3>{t("Đặt lại mật khẩu")}</h3>
              <p>{t("Nhập email bạn đã đăng ký để nhận liên kết đặt lại mật khẩu.")}</p>
            </>
          ) : (
            <p>
              {partner ? 'Dùng email đã được quản trị viên cấp quyền cho tiệm.' : team
                ? t('Dùng email đã được chủ spa liên kết với hồ sơ của bạn.')
                : admin
                  ? t('Dùng email đã được cấp quyền quản trị nền tảng.')
                  : t('Đăng nhập để đặt lịch và theo dõi các lịch hẹn của bạn.')}
            </p>
          )}
          <label>
            Email
            <input
              required
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              placeholder="ban@example.com"
              maxLength={320}
              value={email}
              onChange={(e) => address(e.target.value)}
            />
          </label>
          {!forgot && (
            <div className="mail-pass">
              <label>
                {t("Mật khẩu")}
                <input
                  required
                  type={visible ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={register ? 8 : 1}
                  placeholder={register ? t('Ít nhất 8 ký tự') : t('Nhập mật khẩu')}
                  value={pass}
                  onChange={(e) => password(e.target.value)}
                />
              </label>
              <button
                type="button"
                aria-label={visible ? t('Ẩn mật khẩu') : t('Hiện mật khẩu')}
                onClick={() => reveal(!visible)}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          )}
          {!forgot && (
            <div>
              <label className="remember-device">
                <input type="checkbox" checked={remember} disabled={busy}
                  onChange={e => setRemember(e.target.checked)} />
                {t('Ghi nhớ đăng nhập trên thiết bị này')}
              </label>
              <small>{t('Bỏ chọn nếu dùng thiết bị chung.')}</small>
            </div>
          )}
          {stage === 'login' && link(t('Quên mật khẩu?'), () => change('forgot'))}
        </>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="warning">
          {t(error)}
        </p>
      )}
      <button className="primary full" disabled={busy}>
        {busy
          ? t('Đang xử lý…')
          : verify
            ? t('Tôi đã xác nhận email')
            : forgot
              ? t('Gửi liên kết đặt lại')
              : register
                ? t('Đăng ký và gửi email xác nhận')
                : t('Đăng nhập')}
      </button>
      {verify &&
        link(
          seconds ? t('Gửi lại sau ') + seconds + t(' giây') : t('Gửi lại email xác nhận'),
          () => void run('resend'),
          seconds > 0,
        )}
      {stage === 'login'
        ? !admin && link(t('Lần đầu? Tạo tài khoản'), () => change('register'))
        : link(verify ? t('Dùng email khác') : t('Quay lại đăng nhập'), () => void run('back'))}
      {!admin&&!partner&&!team&&stage==='login'&&<button className="link" type="button" disabled={busy} onClick={()=>void run('google')}>{t('Tiếp tục với Google')}</button>}
    </form>
  )
}
