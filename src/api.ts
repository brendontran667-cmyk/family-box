export const apiURL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? 'http://127.0.0.1:8788'
    : 'https://familybox-booking-hcm.brendon-tran-0923.chatgpt.site')
export type Session = { token: string; id: string; expires: number }
const key = 'familybox:session:v2'
export function currentSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null')
    return value?.token && value?.expires > Date.now() ? value : null
  } catch {
    return null
  }
}
export function persist(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session))
    else sessionStorage.removeItem(key)
  } catch {
    /* Browser storage is optional. State still lives in memory. */
  }
}
export class LoginRequired extends Error {}
export async function api<T>(path: string, session: Session | null, body?: object): Promise<T> {
  const response = await fetch(apiURL + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(session ? { 'X-FamilyBox-Session': session.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'omit',
    signal: AbortSignal.timeout(15000),
  }).catch(() => {
    throw new Error('Không kết nối được với FamilyBox. Hãy kiểm tra mạng và thử lại.')
  })
  const data = await response.json().catch(() => {
    throw new Error('Máy chủ tạm thời không phản hồi. Vui lòng thử lại.')
  })
  if (!response.ok) {
    if (session && response.status === 401) throw new LoginRequired(data.error)
    throw new Error(data.error || 'Yêu cầu không thành công.')
  }
  return data
}
