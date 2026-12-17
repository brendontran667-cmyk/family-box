// The three operator consoles can keep stale orders open while disconnected.
let stale = false
const warning = document.createElement('div')
warning.setAttribute('role', 'alert')
Object.assign(warning.style, {
  position: 'fixed',
  top: '0',
  left: '0',
  right: '0',
  padding: '12px',
  background: '#763416',
  color: 'white',
  zIndex: 99999,
  textAlign: 'center',
})
function offline() {
  stale = true
  warning.textContent = 'Mất kết nối. Tạm dừng lưu thay đổi.'
  document.body.append(warning)
}
window.addEventListener('offline', offline)
window.addEventListener('online', () => {
  if (!stale) return
  warning.textContent = 'Đã có mạng. Tải lại lịch trước khi cập nhật. '
  const button = document.createElement('button')
  button.textContent = 'Tải lại'
  button.onclick = () => location.reload()
  warning.append(button)
})
if (!navigator.onLine) offline()
export function checkConnection() {
  if (stale || !navigator.onLine) throw Error('Hãy kết nối và tải lại dữ liệu trước khi lưu.')
}
