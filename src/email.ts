import { initializeApp, type FirebaseOptions } from 'firebase/app'
import {
  initializeAuth, browserPopupRedirectResolver,
  browserSessionPersistence,
  browserLocalPersistence,
  setPersistence,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'

let auth: Auth | undefined
export function setupEmail(options: FirebaseOptions, appName?: string) {
  if (!auth) {
    auth = initializeAuth(initializeApp(options, appName), {
      ...(appName?{}:{popupRedirectResolver:browserPopupRedirectResolver}),
      persistence: [browserLocalPersistence, browserSessionPersistence],
    })
    auth.languageCode = 'vi'
    // Clear the old screen if a different tab changes the signed-in user.
    let active: string | undefined
    auth.onAuthStateChanged((user) => {
      if (active && active !== user?.uid && !signingOut) location.reload()
      active = user?.uid
    })
  }
  return auth
}
export function emailAuth() {
  if (!auth) throw new Error('Chưa tải được cấu hình đăng nhập.')
  return auth
}
export async function rememberDevice(remember: boolean) {
  await setPersistence(emailAuth(), remember ? browserLocalPersistence : browserSessionPersistence)
}
let signingOut = false
export async function signOutEmail() {
  if (!auth) return
  signingOut = true
  try {
    await signOut(auth)
  } finally {
    signingOut = false
  }
}
export async function tokenFor(user?: User | null) {
  const current = emailAuth().currentUser
  if (!current || !current.emailVerified || (user && user.uid !== current.uid))
    throw new Error('Hãy đăng nhập lại bằng email đã xác nhận.')
  return current.getIdToken()
}
export function emailError(e: unknown) {
  const code = (e as { code?: string })?.code
  const messages: Record<string, string> = {
    'auth/popup-closed-by-user':'Bạn đã đóng cửa sổ đăng nhập.',
    'auth/popup-blocked':'Hãy cho phép cửa sổ bật lên hoặc dùng email.',
    'auth/operation-not-allowed':'Google chưa được bật. Vui lòng dùng email.',
    'auth/account-exists-with-different-credential':'Đăng nhập bằng email trước, sau đó liên kết Google trong tài khoản.',
    'auth/email-already-in-use': 'Email đã có tài khoản. Hãy đăng nhập hoặc chọn Quên mật khẩu.',
    'auth/invalid-email': 'Hãy nhập địa chỉ email hợp lệ.',
    'auth/invalid-credential': 'Email hoặc mật khẩu không đúng.',
    'auth/invalid-login-credentials': 'Email hoặc mật khẩu không đúng.',
    'auth/user-not-found': 'Email hoặc mật khẩu không đúng.',
    'auth/wrong-password': 'Email hoặc mật khẩu không đúng.',
    'auth/weak-password': 'Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự.',
    'auth/too-many-requests': 'Bạn đã thử nhiều lần. Vui lòng đợi ít phút rồi thử lại.',
    'auth/user-disabled': 'Tài khoản đã bị khóa. Hãy liên hệ spa.',
    'auth/network-request-failed': 'Chưa thể kết nối. Vui lòng kiểm tra mạng.',
    'auth/user-token-expired': 'Phiên đã hết hạn. Hãy đăng nhập lại.',
  }
  return code
    ? messages[code] || 'Chưa thể xác thực email. Vui lòng thử lại.'
    : (e as Error).message
}
