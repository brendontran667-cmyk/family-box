import { readFile } from "node:fs/promises"
import { readFileSync } from 'node:fs'
import { portalStyle } from '../backend/portal-style.js'

async function portalFixture(page,host,html,role) {
  await page.route(host+'/tn-logo.png',r=>r.fulfill({path:'public/tn-logo.png'}))
  await page.route(host+'/images/highlands.jpg',r=>r.fulfill({path:'public/images/highlands.jpg'}))
  await page.route(host+'/fonts/*',r=>{
    const file=new URL(r.request().url()).pathname.split('/').pop()
    const family=file.startsWith('lora-')?'@fontsource-variable/lora':'@fontsource/be-vietnam-pro'
    return r.fulfill({path:'node_modules/'+family+'/files/'+file})
  })
  const mail=readFileSync('src/email.css','utf8')
  const base=role==='admin'?mail:role==='team'?readFileSync('backend/team.css','utf8')+mail:mail+readFileSync('backend/partner.css','utf8')
  return (await html.text()).replace(portalStyle,()=>base+portalStyle)
}
async function checkPortal(page,role,screen) {
  const initial=page.viewportSize()
  const logo=page.locator('.tn-mark').first()
  await expect(logo).toBeVisible()
  await logo.evaluate(img=>img.decode())
  await expect(logo).toHaveAttribute('src','/tn-logo.png')
  for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:width>760?950:844})
    await page.evaluate(()=>document.fonts.ready)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),role+' '+screen+' '+width).toBe(width)
    if(process.env.PORTAL_SHOTS)await page.screenshot({path:'.tmp/tn-'+role+screen+width+'.png',animations:'disabled'})
  }
  await page.setViewportSize(initial)
}
import { test, expect } from '@playwright/test'
import { adminPage } from '../backend/admin.js'
import { bundleAdmin } from '../backend/build.mjs'
import { settings, publicConfig } from '../backend/business.js'
import { database } from './db.mjs'
const web = {
  apiKey: 'local-test-key',
  projectId: 'tn-spa-bmt-667',
  appId: 'test',
  authDomain: 'tn-spa-bmt-667.firebaseapp.com',
}
const email = 'spa@example.test'
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const user = {
  localId: 'test'.repeat(7),
  email,
  providerUserInfo: [{ providerId: 'password', email }],
}
async function stub(page) {
  let verified = false
  const sent = []
  function idToken() {
    const now = Math.floor(Date.now() / 1000)
    const part = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
    return (
      part({ alg: 'test' }) +
      '.' +
      part({
        iat: now,
        exp: now + 3600,
        sub: user.localId,
        email,
        email_verified: verified,
        auth_time: now,
      }) +
      '.test'
    )
  }
  await page.route('https://*.googleapis.com/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('sendOobCode')) sent.push(route.request().postDataJSON().requestType)
    let json = {
      ...user,
      idToken: idToken(),
      expiresIn: '3600',
      refreshToken: 'localtest',
      registered: true,
    }
    if (path.endsWith(':lookup')) json = { users: [{ ...user, emailVerified: verified }] }
    if (path.endsWith('/token'))
      json = {
        access_token: idToken(),
        expires_in: '3600',
        refresh_token: 'localtest',
        id_token: idToken(),
        user_id: user.localId,
        project_id: web.projectId,
      }
    await route.fulfill({ json })
  })
  return {
    verify: () => {
      verified = true
    },
    sent,
  }
}
test('customer registers, verifies, starts a session, signs out, requests a password reset', async ({
  page,
}) => {
  test.skip(!!process.env.LIVE_CHECK)
  const auth = await stub(page)
  const c = publicConfig(await settings(database()))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/catalog', (r) => r.fulfill({ json: { ...c, firebase: web } }))
  await page.route('**/logout', (r) => r.fulfill({ json: { ok: true } }))
  const actions = []
  await page.addInitScript(() => {
    let current = null
    const sub = {
      toJSON: () => ({ endpoint: 'https://web.push.apple.com/test' }),
      unsubscribe: async () => {
        current = null
        return true
      },
    }
    Object.defineProperty(Notification, 'requestPermission', { value: async () => 'granted' })
    Object.defineProperty(navigator.serviceWorker, 'register', {
      value: async () => ({
        active: { state: 'activated' },
        pushManager: {
          getSubscription: async () => current,
          subscribe: async () => (current = sub),
        },
      }),
    })
  })
  await page.route('**/favorite-techs', r => r.fulfill({ json: [] }))
  await page.route(/firebase_messaging\.js/, r => r.fulfill({
    contentType: 'application/javascript',
    body: `export const getMessaging = () => ({})
      export async function getToken(_, options) {
        await options.serviceWorkerRegistration.pushManager.subscribe()
        return 'device-test-token'
      }
      export async function deleteToken() {
        const worker = await navigator.serviceWorker.register()
        await (await worker.pushManager.getSubscription()).unsubscribe()
      }`,
  }))
  await page.route('**/push', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { firebaseConfig: { ...web, messagingSenderId: '12345' } } })
    const { action } = r.request().postDataJSON()
    actions.push(action)
    return r.fulfill({ json: { active: action !== 'disable' } })
  })
  await page.route('**/link-legacy',r=>r.fulfill({json:r.request().method()==='GET'?{available:true}:{count:2}}))
  let moved
  const day = new Date(Date.now() + 31 * 36e5).toISOString().slice(0, 10)
  const appointment = {
    id: 'demo',
    mode: 'home',
    area: c.areas[0].name,
    service: 0,
    duration: 60,
    price: 480000,
    day,
    hour: '10:00',
    status: 'confirmed',
  }
  await page.route('**/bookings/demo/move', (r) => {
    moved = r.request().postDataJSON()
    return r.fulfill({ json: { id: 'demo' } })
  })
  let liked = []
  await page.route('**/favorites', (r) => {
    if (r.request().method() === 'POST') {
      const data = r.request().postDataJSON()
      liked = data.enabled ? [data.service] : []
    }
    return r.fulfill({ json: liked })
  })
  await page.route('**/bookings', (r) =>
    r.fulfill({
      json: [{ ...appointment, payout:{bank:'Test Bank',account:'000012345',recipient:'Test'},startCodes:[{techId:1,name:'Mai',code:'012345',expires:Date.now()+60000}], change: moved, moveNotice: moved ? 'Đang chờ duyệt đổi giờ.' : '' }],
    }),
  )
  await page.route('**/identity', (r) => r.fulfill({ json: { id: user.localId, email } }))
  await page.goto('./')
  await click(page, /^Lịch (hẹn )?của tôi$/)
  await expect(page.getByText('Tiếp tục với Google')).toBeVisible()
  await click(page, 'Lần đầu? Tạo tài khoản')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('ExampleTestOnly')
  await click(page, 'Đăng ký và gửi email xác nhận')
  await expect(page.getByText(/Đã gửi thư xác nhận/)).toBeVisible()
  expect(auth.sent).toEqual(['VERIFY_EMAIL'])
  await click(page, 'Tôi đã xác nhận email')
  await expect(page.getByText(/Chưa thấy xác nhận/)).toBeVisible()
  auth.verify()
  await click(page, 'Tôi đã xác nhận email')
  await expect(page.locator('.account').getByText(email, { exact: true })).toBeVisible()
  await expect(page.getByText('012345',{exact:true})).toBeVisible()
  await expect(page.getByText('000012345',{exact:true})).toBeVisible()
  await page.route('**/membership',r=>r.fulfill({json:{tier:'Bạc',paid:2400000,next:5000000,code:'ABCDEF123456',invited:2,passes:[],plans:[]}}))
  await page.getByText('Thành viên · Gói của tôi · Giới thiệu').click()
  await expect(page.getByText(/Hạng Bạc/)).toBeVisible()
  await expect(page.getByLabel('Liên kết giới thiệu')).toHaveValue(/ref=ABCDEF123456/)
  await page.getByText('Thành viên · Gói của tôi · Giới thiệu').click()
  await page.locator('summary').filter({hasText:'Liên kết lịch cũ'}).click()
  await page.getByLabel('Mã tài khoản cũ').fill('ABCDEF1234567890')
  await page.getByLabel('Authenticator OTP').fill('001234')
  await page.getByLabel(/Chuyển lịch một lần/).check()
  await click(page,'Liên kết lịch cũ bằng OTP')
  await expect(page.getByText(/Số lịch đã liên kết · 2/)).toBeVisible()
  await page.getByRole('dialog').getByText('Cài ứng dụng & thông báo').click()
  await click(page, 'Bật thông báo')
  await click(page, 'Gửi thông báo thử')
  await expect(page.getByText(/Đã gửi thử/)).toBeVisible()
  await click(page, 'Tắt trên máy này')
  await expect(page.getByText(/Đã tắt trên thiết bị/)).toBeVisible()
  expect(actions).toEqual(['enable', 'test', 'disable'])
  await click(page, 'Đóng')
  await click(page, /^Lịch (hẹn )?của tôi$/)
  await page.getByText('Đổi lịch', { exact: true }).click()
  await page.getByLabel('Giờ mới').selectOption('12:00')
  await click(page, 'Gửi yêu cầu đổi giờ')
  await expect(page.getByText(/Đang chờ duyệt đổi giờ/)).toBeVisible()
  expect(moved).toEqual({ day, hour: '12:00' })
  await click(page, 'Đóng')
  await click(page, 'Yêu thích Massage toàn thân')
  await expect(page.getByRole('button', { name: 'Yêu thích Massage toàn thân' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.reload()
  await expect(page.getByRole('button', { name: 'Yêu thích Massage toàn thân' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await click(page, /^Lịch (hẹn )?của tôi$/)
  await click(page, 'Đăng xuất')
  await click(page, /^Lịch (hẹn )?của tôi$/)
  await click(page, 'Quên mật khẩu?')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await click(page, 'Gửi liên kết đặt lại')
  await expect(page.getByText(/Nếu email đã đăng ký/)).toBeVisible()
  expect(auth.sent).toEqual(['VERIFY_EMAIL', 'PASSWORD_RESET'])
})
test('owner signs in through the email form and protected API before viewing services', async ({
  page,
}) => {
  const auth = await stub(page)
  auth.verify()
  const env = database(),
    c = await settings(env)
  c.brand='TN Spa & Beauty'
  const fields = {
    active: true,
    week: [1],
    open: '08:00',
    close: '20:00',
    services: [0],
    off: [],
    id: 0,
  }
  c.spas = [
    {
      ...fields,
      name: 'Tiệm thử',
      rooms: 3,
      area: 0,
      prices: [],
      address: 'Địa chỉ thử',
      share: 0,
    },
  ]
  c.staff = [{ ...fields, name: 'Nhân viên thử', areas: [0], spas: [], home: true }]
  const html = adminPage(true, await bundleAdmin(), c.brand, 'services', web)
  const host = 'http://127.0.0.1:5188'
  // Keep the Vite service worker from serving the guest SPA over our mock admin route.
  await page.addInitScript(()=>Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw new Error('Local fixture')}}))
  const pageBody=await portalFixture(page,host,html,'admin')
  await page.route(host + '/admin**', async (r) =>
    r.fulfill({ body: pageBody, headers: Object.fromEntries(html.headers) }),
  )
  await page.route(host + '/ops/**', async (r) => {
    const req = r.request()
    expect(req.headers()['x-familybox-session']).toBeTruthy()
    if (req.url().endsWith('push')) return r.fulfill({ json: { firebaseConfig: { ...web, messagingSenderId: '12345' } } })
    if (req.url().endsWith('audit'))
      return r.fulfill({
        json: {
          ready: false,
          logs: [{ actor: email, event: 'Thao tác thử', ref: 'v1', at: Date.now() }],
        },
      })
    if (req.method() === 'POST' && req.url().endsWith('config'))
      Object.assign(c, req.postDataJSON(), { version: c.version + 1 })
    await r.fulfill({
      json: req.url().endsWith('config') ? c : req.url().endsWith('identity') ? { email, role: 'owner' } : [],
    })
  })
  let uploaded
  await page.route(host+'/ops/appIcon',r=>{
    if(r.request().method()==='POST')uploaded=r.request().postDataJSON()
    return r.fulfill({json:{version:uploaded?1:0}})
  })
  await page.goto(host + '/admin?view=services')
  await checkPortal(page,'admin','login')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('ExampleTestOnly')
  await click(page, 'Đăng nhập')
  await expect(page.getByRole('button', { name: 'Xóa Massage chân' })).toBeVisible()
  await checkPortal(page,'admin','inside')
  await page.evaluate(()=>sessionStorage.clear())
  await page.reload()
  await expect(page.getByRole('button',{name:'Xóa Massage chân'})).toBeVisible()
  await click(page, 'Spa')
  await page.getByText(/Phân công ngay/).click()
  await page.getByLabel('Nhân viên thử').check()
  await click(page, 'Lưu phân công')
  await expect(page.getByText(/1 KTV phù hợp/)).toBeVisible()
  expect(c.staff[0].spas).toEqual([0])
  await click(page, 'Cài app & thông báo')
  await expect(page.getByText('Cài lên màn hình chính')).toBeVisible()
  await click(page,'Cấu hình chung')
  await expect(page.getByText(/KHÔNG CHUYỂN TIỀN/)).toBeVisible()
  const plans=[]
  await page.route(host+'/ops/club',r=>{
    if(r.request().method()==='POST')plans.push({...r.request().postDataJSON(),id:'1',active:true})
    return r.fulfill({json:{cfg:{levels:{},enabled:false},team:[],ledger:[],plans,passes:[]}})
  })
  await page.setViewportSize({width:375,height:812})
  await page.getByText('Gói tháng, thẻ quà tặng và tự giao ca').click()
  await page.getByText('Tạo gói và quy định sử dụng').click()
  await page.getByLabel('Tên hiển thị').fill('Gói thử tháng')
  await page.getByLabel('Giá bán (đ)').fill('1000000')
  await page.getByLabel('Dịch vụ áp dụng').selectOption('0')
  await page.getByLabel('Số lượt',{exact:true}).fill('4')
  await page.getByLabel(/Giá trị tối đa mỗi lượt/).fill('250000')
  await click(page,'Tạo và mở bán')
  await expect(page.locator('article b').filter({hasText:'Gói thử tháng · 1.000.000đ'})).toBeVisible()
  expect(plans[0].kind).toBe('month')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
  await page.setViewportSize({width:1280,height:900})
  await click(page,'Giao diện')
  page.once('dialog',d=>d.accept())
  await page.locator('input[name=image]').first().setInputFiles('public/images/spa.webp')
  await click(page,'Lưu biểu tượng')
  await expect.poll(()=>Object.keys(uploaded?.images??{})).toEqual(['180','192','512'])
  const guest=page.frameLocator('iframe[title="Trang khách xem trước"]')
  await page.getByLabel('Nút đặt lịch',{exact:true}).fill('Xem lịch hôm nay')
  await expect(guest.locator('.begin')).toContainText('Xem lịch hôm nay')
  await click(page,'Điện thoại')
  await expect.poll(()=>guest.locator('body').evaluate(()=>innerWidth)).toBe(390)
  await page.route(host+'/ops/daily**',r=>r.fulfill({json:{rows:[{booking:'sample',paid_at:Date.now(),service:'Trị liệu',amount:300000,prepaid:100000,tip:0,tech_amount:150000,spa_amount:120000,platform:30000}],summary:{count:1,cash:200000,prepaid:100000,tips:0,tech:150000,spa:120000,platform:30000,errors:[]},debts:[],hash:'test'}}))
  await click(page,'Hủy thay đổi')
  await click(page,'Trung tâm vận hành')
  await expect(page.getByText('200.000đ',{exact:true})).toBeVisible()
  const download=page.waitForEvent('download')
  await click(page,'Xuất Excel đối soát')
  expect((await download).suggestedFilename()).toMatch(/xlsx$/)
  await page.evaluate(()=>window.print=()=>{})
  await page.getByRole('button',{name:/In phiếu/}).click()
  await page.emulateMedia({media:'print'})
  await expect(page.locator('.print-tn')).toBeVisible()
  await expect(page.locator('.print-tn')).toContainText('Đã thu 200.000đ')
  await page.emulateMedia({media:'screen'})
  await click(page, 'Nhật ký quản trị')
  await expect(page.getByText(/Thao tác thử/)).toBeVisible()
})

test('KTV mobile login, accept a shift and open directions, calendar, income, notification settings', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const login = await stub(page)
  login.verify()
  const host = 'https://staff.example.test'
  const html = adminPage(true, await bundleAdmin(true), 'TN Spa & Beauty', null, web, true)
  const pageBody=await portalFixture(page,host,html,'team')
  const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
  const order = {
    id: crypto.randomUUID(),
    day,
    hour: '10:00',
    stage: 'offered',
    mode: 'home',
    service: 'Massage',
    duration: 60,
    price: 480000,
    area: 'Trung tâm',
    end: Date.now() + 3600000,
    revision: 1,
  }
  await page.route(host + '/ktv/', async (r) =>
    r.fulfill({ body: pageBody, headers: Object.fromEntries(html.headers) }),
  )
  await page.route(host + '/team', async (r) => {
    if (r.request().method() === 'POST') {
      expect(r.request().postDataJSON()).toEqual({ action: 'accepted', id: order.id, revision: 1 })
      Object.assign(order, {
        stage: 'accepted',
        phone: '0900000000',
        place: 'Đường thử',
        revision: 2,
      })
      return r.fulfill({ json: { ok: true } })
    }
    return r.fulfill({
      json: {
        name: 'An',
        ready: true,
        orders: [order],
        calendar: { off: [], shifts: [], week: [1], open: '09:00', close: '16:00' },
        income: [],
      },
    })
  })
  await page.route(host + '/team/push', (r) => r.fulfill({ json: {} }))
  await page.goto(host + '/ktv/')
  await checkPortal(page,'team','login')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('ExampleTestOnly')
  await click(page, 'Đăng nhập')
  const notify=booking=>page.evaluate(booking=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{booking}})),booking)
  await expect(page.getByRole('button',{name:'Nhận ca'})).toBeVisible()
  await checkPortal(page,'team','inside')
  await notify(crypto.randomUUID())
  await expect(page.getByText(/Lịch không còn khả dụng/)).toBeVisible()
  await notify(order.id)
  await expect(page.locator('section.notice').filter({hasText:'#'+order.id.slice(0,8).toUpperCase()})).toBeVisible()
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0)
  await click(page, 'Nhận ca')
  await expect(page.getByRole('link', { name: 'Chỉ đường' })).toHaveAttribute(
    'href',
    /google.com\/maps\/dir/,
  )
  await expect(page.getByRole('link',{name:'Gọi khách'})).toHaveAttribute('href','tel:0900000000')
  Object.assign(order,{stage:'travel',lead:true})
  const points=[]
  await page.route(host+'/team/trip/'+order.id,r=>{
    if(r.request().method()==='POST')points.push(r.request().postDataJSON())
    return r.fulfill({json:[]})
  })
  await page.evaluate(()=>sessionStorage.clear())
  await page.reload()
  await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{value:{watchPosition:fn=>{fn({coords:{latitude:12.68,longitude:108.04}});return 1},clearWatch:()=>{}}}))
  await click(page,'Bản đồ lịch hẹn')
  await click(page,'Chia sẻ vị trí với khách và quản trị khi đang đi')
  await expect(page.getByText('Đang chia sẻ vị trí')).toBeVisible()
  await click(page,'Dừng gửi vị trí')
  await expect.poll(()=>points.length).toBe(2)
  expect(points[1]).toEqual({stop:true,session:points[0].session})
  await expect(page.getByRole('link',{name:'Chỉ đường'})).toBeVisible()
  await click(page, 'Lịch tuần')
  await expect(page.getByText('Lưu lịch làm việc')).toBeVisible()
  await click(page, 'Thu nhập')
  await expect(page.getByText('Thu nhập của tôi')).toBeVisible()
  await click(page, 'Thông báo')
  await expect(page.getByText(/Cài lên màn hình chính/).first()).toBeVisible()
  await expect(page.getByText('Đang mở trong trình duyệt')).toBeVisible()
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
  await expect(page.getByText(/Đã cài. Mở lại/)).toBeVisible()
})

test('customer chat keeps its composer visible on mobile and desktop', async ({ page }) => {
  const auth = await stub(page)
  auth.verify()
  const c = publicConfig(await settings(database()))
  await page.route('**/catalog', (r) => r.fulfill({ json: { ...c, firebase: web } }))
  await page.route('**/identity', (r) => r.fulfill({ json: { id: user.localId, email } }))
  await page.route('**/favorites', (r) => r.fulfill({ json: [] }))
  let messages = []
  await page.route('**/chat', (r) => {
    if (r.request().method() === 'POST')
      messages = [
        { id: 'm1', at: Date.now(), owner: false, message: r.request().postDataJSON().message },
        { id: 'm2', at: Date.now(), owner: true, message: 'Spa đã nhận được tin của bạn.' },
      ]
    return r.fulfill({ json: messages })
  })
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./?chat=1')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('ExampleTestOnly')
  await click(page, 'Đăng nhập')
  const chat = page.locator('.guest-chat')
  await expect(chat.getByText('Spa có thể giúp gì cho bạn?')).toBeVisible()
  await expect(chat.getByRole('button', { name: 'Gửi' })).toBeDisabled()
  await chat.getByRole('textbox').fill('Tôi muốn hỏi về dịch vụ.')
  await chat.getByRole('button', { name: 'Gửi' }).click()
  await expect(chat.locator('.incoming')).toContainText('Spa đã nhận được tin')
  await expect(chat.locator('.outgoing')).toContainText('Tôi muốn hỏi')
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 740 })
    const box = await chat.getByRole('button', { name: 'Gửi' }).boundingBox()
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(box.y + box.height).toBeLessThanOrEqual(740)
  }
})

test('partner signs in, edits own shop, services and team, exports income on a narrow screen',async({page})=>{
 const auth=await stub(page)
 auth.verify()
 const host='https://partner.example.test'
 const html=adminPage(true,await bundleAdmin('partner'),'TN Spa & Beauty',null,web,'partner')
  const pageBody=await portalFixture(page,host,html,'partner')
 await page.route(host+'/partner',async r=>r.fulfill({body:pageBody,headers:Object.fromEntries(html.headers)}))
 const week={open:'09:00',close:'19:00',off:[],week:[1,2,3,4,5],services:[0]}
 const data={shop:{...week,id:0,name:'Sen Xanh',rooms:2,address:'Địa chỉ thử',prices:[]},version:1,email,area:'Buôn Ma Thuột',proposals:[],orders:[],staff:[],
 services:[{id:0,name:'Massage chân',minutes:[60],spa:[420000]}],customers:1,returning:0,
 income:[{booking:'123456789',day:new Date(Date.now()+25200000).toISOString().slice(0,10),amount:420000,service:'Massage chân',tech_amount:280000,spa_amount:120000,platform:20000,tip:0,holder:'spa',balances:{tech:280000,spa:0,platform:20000},reviews:[{tech:'Mai',tech_id:1,stars:5,spaComment:'Rất tốt'}]}]}
 const actions=[]
 await page.route(host+'/partner/api',r=>{
 const req=r.request()
 expect(req.headers()['x-familybox-session']).toBeTruthy()
 if(req.method()==='POST'){
 const v=req.postDataJSON()
 actions.push(v.action)
 expect(v.spaId).toBe(0)
 data.version++
 if(v.action==='shop')data.shop=v.data
 if(v.action==='addStaff')data.staff.push({...v.data,id:1})
 return r.fulfill({json:{ok:true}})
 }
 return r.fulfill({json:data})
 })
 await page.route(host+'/partner/push',r=>r.fulfill({json:{firebaseConfig:{...web,messagingSenderId:'123'}}}))
 await page.setViewportSize({width:320,height:820})
 await page.goto(host+'/partner')
  await checkPortal(page,'partner','login')
 await page.getByLabel('Email',{exact:true}).fill(email)
 await page.getByLabel('Mật khẩu',{exact:true}).fill('ExampleTestOnly')
 await click(page,'Đăng nhập')
 await expect(page.getByText('Sen Xanh')).toBeVisible()
  await checkPortal(page,'partner','inside')
 const fits=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
 await fits()
 await page.evaluate(()=>sessionStorage.clear())
 await page.reload()
 await expect(page.getByText('Sen Xanh')).toBeVisible()
 await click(page,'Tiệm')
 await fits()
 await page.getByLabel('Tên tiệm').fill('Sen Mới')
 await click(page,'Lưu thông tin tiệm')
 await expect(page.getByText('Sen Mới')).toBeVisible()
 await click(page,'Dịch vụ')
 await fits()
 await page.getByPlaceholder('Giá riêng (đ)').fill('450000')
 await click(page,'Lưu dịch vụ và giá')
 await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible()
 await click(page,'KTV')
 await click(page,'Thêm KTV')
 await page.getByLabel('Tên KTV').fill('Mai')
 await click(page,'Lưu hồ sơ KTV')
 await expect(page.getByRole('heading',{name:'Mai'})).toBeVisible()
 await fits()
 await click(page,'Doanh thu')
 await fits()
 const [download]=await Promise.all([page.waitForEvent('download'),click(page,'Xuất Excel')])
 expect(download.suggestedFilename()).toMatch(/\.xlsx$/)
 const {unzipSync,strFromU8}=await import('fflate')
 const files=unzipSync(await readFile(await download.path()))
 expect(strFromU8(files['xl/worksheets/sheet1.xml'])).toContain('420000')
 await click(page,'Đánh giá')
 await expect(page.getByText('Rất tốt')).toBeVisible()
 await fits()
 await click(page,'Thông báo')
 await expect(page.getByText('Thông báo lịch hẹn')).toBeVisible()
 await fits()
 expect(actions).toEqual(['shop','services','addStaff'])
 await page.setViewportSize({width:1440,height:900})
 await click(page,'Lịch hẹn')
 await expect(page.getByRole('heading',{name:'Lịch hẹn',exact:true})).toBeVisible()
})

for(const remember of [true,false]){
  test('mobile app reopens after 13 hours, remember='+remember,async({context})=>{
    test.skip(!!process.env.LIVE_CHECK)
    const login=await stub(context)
    login.verify()
    const c=publicConfig(await settings(database()))
    await context.route('**/catalog',r=>r.fulfill({json:{...c,firebase:web}}))
    for(const path of ['bookings','favorites','favorite-techs','identity','link-legacy','logout','push'])
      await context.route('**/'+path,r=>r.fulfill({json:[]}))
    async function open(hours){
      const p=await context.newPage()
      await p.setViewportSize({width:375,height:812})
      await p.clock.setFixedTime(new Date(Date.now()+hours*3600000))
      await p.goto('./?history')
      return p
    }
    const first=await open(0)
    const box=first.getByRole('checkbox',{name:/Ghi nhớ đăng nhập/})
    await expect(box).toBeChecked()
    if(!remember)await box.uncheck()
    await first.getByLabel('Email',{exact:true}).fill(email)
    await first.getByLabel('Mật khẩu',{exact:true}).fill('ExampleTestOnly')
    await click(first,'Đăng nhập')
    await expect(first.locator('.account')).toContainText(email)
    expect(await first.evaluate(()=>JSON.stringify(localStorage))).not.toContain('ExampleTestOnly')
    await first.close()
    const second=await open(13)
    if(remember){
      await expect(second.locator('.account')).toContainText(email)
      await click(second,'Đăng xuất')
      await expect(second.locator('.account')).toHaveCount(0)
      await second.close()
      const third=await open(14)
      await expect(third.getByLabel('Email',{exact:true})).toBeVisible()
    }else await expect(second.getByLabel('Email',{exact:true})).toBeVisible()
  })
}

test('mobile checkout separates weekly and sequential choices and saves no phone or address offline',async({page})=>{
 const login=await stub(page)
 login.verify()
 const c=publicConfig(await settings(database()))
 await page.setViewportSize({width:375,height:812})
 await page.route('**/catalog',r=>r.fulfill({json:{...c,bookingExtras:true,firebase:web}}))
 for(const path of ['identity','bookings','favorites','favorite-techs','waitlist','link-legacy'])await page.route('**/'+path,r=>r.fulfill({json:[]}))
 await page.route('**/quote',r=>r.fulfill({json:{total:r.request().postDataJSON().basePrice,pointsBalance:0,promoCode:'',pointsUsed:0,pointsDiscount:0,promoDiscount:0}}))
 await page.goto('./')
 await click(page,/Chọn giờ hẹn/)
 const modal=page.getByRole('dialog')
 await modal.locator('.day-strip button').nth(2).click()
 await click(modal,/Chọn lúc 18:00/)
 await page.getByLabel('Email',{exact:true}).fill(email)
 await page.getByLabel('Mật khẩu',{exact:true}).fill('ExampleTestOnly')
 await click(modal,'Đăng nhập')
 await page.getByText('Ghép dịch vụ hoặc đặt hằng tuần').click()
 await page.getByLabel('Thêm dịch vụ nối tiếp').selectOption({index:1})
 await expect(page.getByText(/Cùng KTV, hủy cả buổi/)).toBeVisible()
 await click(modal,'Bỏ')
 await page.getByLabel(/Số buổi cùng giờ/).selectOption('3')
 await expect(page.getByText(/Mỗi buổi một dịch vụ/)).toBeVisible()
 await expect(page.getByLabel('Thêm dịch vụ nối tiếp')).toHaveCount(0)
 await page.getByLabel('Họ và tên').fill('Test Client')
 await page.getByLabel('Số điện thoại').fill('0900000000')
 await page.context().setOffline(true)
 await click(modal,'Lưu lịch nháp trên máy')
 await expect(page.getByText(/Đã lưu trên máy này/)).toBeVisible()
 const saved=await page.evaluate(()=>Object.entries(localStorage).find(([key])=>key.startsWith('tn:draft:'))?.[1])
 expect(JSON.parse(saved).weeks).toBe(3)
 expect(saved).not.toMatch(/0900000000|Test Client|address|lat"|lng"/)
 await page.context().setOffline(false)
})

test('owner planner syncs across devices, keeps conflicting edits and retries offline saves', async ({browser})=>{
  const {profitWorkspace}=await import('../backend/profit.js')
  const docs=new Map()
  const store={
    snapshot:async path=>docs.get(path),
    commit:async ([[path,data,guard]])=>{
      expect(guard).toBe(docs.get(path)?.time??false)
      docs.set(path,{data,time:String(data.version)})
    }
  }
  let offline=false
  const host='http://127.0.0.1:5188'
  const bundle=await bundleAdmin()
  const config=await settings(database())
  async function open(){
    // Keep the Vite guest worker from intercepting admin reloads in CI.
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.addInitScript(()=>Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw new Error('Local fixture')}}))
    const auth=await stub(page)
    auth.verify()
    const html=adminPage(true,bundle,config.brand,'profit',web)
    const body=await portalFixture(page,host,html,'admin')
    await page.route(host+'/admin**',r=>r.fulfill({body,headers:Object.fromEntries(html.headers)}))
    await page.route(host+'/ops/**',async r=>{
      const req=r.request()
      expect(req.headers()['x-familybox-session']).toBeTruthy()
      const path=new URL(req.url()).pathname
      if(path==='/ops/profit'){
        if(offline)return r.abort()
        try{
          const data=req.method()==='POST'?req.postDataJSON():null
          return r.fulfill({json:await profitWorkspace(store,user.localId,data,Date.now())})
        }catch(e){return r.fulfill({status:e.status||500,json:{error:e.message}})}
      }
      return r.fulfill({json:path==='/ops/config'?config:path==='/ops/identity'?{role:'owner',email}:[]})
    })
    await page.goto(host+'/admin?view=profit')
    await page.getByLabel('Email',{exact:true}).fill(email)
    await page.getByLabel('Mật khẩu',{exact:true}).fill('ExampleTestOnly')
    await click(page,'Đăng nhập')
    return page
  }
  const a=await open()
  const tool=p=>p.frameLocator('iframe[title="Tính lãi gói dịch vụ"]')
  const qty=p=>tool(p).getByLabel('Chill SL lẻ')
  const synced=p=>expect(tool(p).locator('#status')).toContainText('Đã đồng bộ')
  await synced(a)
  await qty(a).fill('23')
  await synced(a)
  const b=await open()
  await expect(qty(b)).toHaveValue('23')
  // Simulate a browser that only has the pre-sync admin storage.
  await b.evaluate(()=>{
    const key='familybox-admin-profit-v2'
    const cache=key+':sync:spa@example.test'
    const {db}=JSON.parse(localStorage.getItem(cache))
    db.plans[0].name='Kịch bản cũ'
    localStorage.setItem(key,JSON.stringify(db))
    localStorage.removeItem(cache)
  })
  await b.reload()
  await expect(tool(b).locator('#conflict')).toBeVisible()
  await expect(tool(b).locator('#scenario option')).toHaveText('Kịch bản cũ')
  b.once('dialog',d=>d.accept())
  await tool(b).locator('#restore').click()
  await synced(b)
  await expect(qty(b)).toHaveValue('23')
  await qty(a).fill('24')
  await synced(a)
  await qty(b).fill('25')
  await expect(tool(b).locator('#conflict')).toBeVisible()
  await tool(b).locator('#merge').click()
  await synced(b)
  await a.reload()
  await expect(tool(a).locator('#scenario option')).toHaveCount(2)
  await expect(qty(a)).toHaveValue('25')
  await tool(a).locator('#scenario').selectOption('0')
  await expect(qty(a)).toHaveValue('24')
  offline=true
  await qty(a).fill('31')
  await expect(tool(a).locator('#status')).toContainText('Chưa đồng bộ')
  offline=false
  await a.reload()
  await synced(a)
  await b.reload()
  await expect(qty(b)).toHaveValue('31')
  await a.close()
  await b.close()
})
