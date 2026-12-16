import { check, limit } from './auth.js'
import { deliver } from './push.js'

export async function chat(env, user, owner, path, body, now) {
  const id = owner ? path.split('/')[3] : user.id
  if (owner && !id && !body) {
    const threads = await env.store.query('supportThreads', 'updated', 'GREATER_THAN', 0)
    return threads.sort((a, b) => b.updated - a.updated).map(({ id, email, messages, updated }) => {
      const latest = messages?.at(-1)
      return {
        id,
        email,
        preview: latest?.message ?? '',
        lastAt: latest?.at ?? updated,
        lastOwner: latest?.owner ?? false,
      }
    })
  }
  check(typeof id === 'string' && /^[\w-]{1,128}$/.test(id), 400, 'Hội thoại không hợp lệ.')
  const key = 'supportThreads/' + id
  const previous = await env.store.snapshot(key)
  const thread = previous?.data ?? { id, email: user.email, messages: [] }
  if (!body) return thread.messages
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  check(
    message.length > 0 && message.length <= 1000 && (!owner || previous),
    400,
    'Kiểm tra nội dung hoặc hội thoại.',
  )
  await limit(env, 'chat:' + user.id, 30, 60000, now)
  const messages = [...thread.messages, { id: crypto.randomUUID(), message, owner, at: now }].slice(
    -100,
  )
  await env.store.commit([[key, { ...thread, messages, updated: now }, previous?.time ?? false]])
  if (env.PUSH_VAPID)
    await deliver(env, owner ? 'u-' + id : 'owner', 'Bạn có tin nhắn hỗ trợ mới.').catch(() => {})
  return messages
}
