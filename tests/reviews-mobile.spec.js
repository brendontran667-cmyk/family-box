import { test, expect } from '@playwright/test'
import { build } from 'esbuild'

let pageHtml
test.beforeAll(async () => {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
      import {createRoot} from 'react-dom/client'
      import {Ratings} from './src/Reviews'
      import {install} from './src/booking'
      import {Modal} from './src/Controls'
      import './src/style.css'
      import './src/responsive.css'
      import './src/checkout.css'
      import './src/appearance.css'
      import './src/home.css'
      import './src/booking-panel.css'
      install({firebase:{},areas:[],services:[{active:true,name:'Massage vai gáy'}],managedStaff:true,open:'08:00',close:'20:00',step:30})
      const b={id:'demo',duration:45,service:0,technician:'Mai',techId:1,groupAssignments:[{techId:1,name:'Nguyễn Thị Mai'},{techId:2,name:'Bảo Anh'}]}
      createRoot(document.getElementById('root')).render(<Modal title="Đánh giá buổi massage" close={()=>{}}><Ratings b={b} favorites={{items:[]}} session={{email:'demo'}} book={()=>{}}/></Modal>)
    `,
    },
    bundle: true,
    write: false,
    outdir: 'out',
    jsx: 'automatic',
    external: ['/images/*'],
    define: { 'import.meta.env': '{"BASE_URL":"/"}' },
    plugins: [
      {
        name: 'test-api',
        setup(plugin) {
          plugin.onResolve({ filter: /^\.\/api$/ }, () => ({ path: 'stub', namespace: 'fixture' }))
          plugin.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
            contents:
              "export const apiURL=''; export async function api(path,session,body){window.submitted=body}",
          }))
        },
      },
    ],
  })
  const file = (ext) => outputFiles.find((x) => x.path.endsWith(ext)).text
  pageHtml =
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    file('.css') +
    '</style><div id="root"></div><script>' +
    file('.js').replaceAll('</script', '<\\/script') +
    '</script>'
})
test.use({ isMobile: true, hasTouch: true })
for (const [width, height] of [
  [320, 640],
  [390, 844],
  [430, 932],
]) {
  test('Independent therapist ratings on ' + width + 'px', async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.setContent(pageHtml)
    const cards = page.locator('.review-card')
    await expect(cards).toHaveCount(2)
    const first = cards.first()
    const submit = first.getByRole('button', { name: 'Gửi đánh giá' })
    await expect(submit).toBeDisabled()
    for (const [i, n] of [5, 4, 3, 2, 1].entries()) {
      await first
        .locator('.review-stars')
        .nth(i)
        .getByRole('button', { name: n + ' sao' })
        .tap()
    }
    await first.getByRole('button', { name: 'Có', exact: true }).tap()
    await expect(first.getByText('Rất hài lòng')).toBeVisible()
    await expect(cards.last().getByRole('button', { name: 'Gửi đánh giá' })).toBeDisabled()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(
      await page.getByRole('dialog').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1)
    await page.getByRole('dialog').evaluate((el) => (el.scrollTop = 0))
    await page.screenshot({ path: info.outputPath('review.png') })
    await first.getByRole('textbox').fill('Dịch vụ tốt')
    await submit.tap()
    await expect(first).toContainText('5/5')
    expect(await page.evaluate(() => window.submitted)).toEqual({
      techId: 1,
      stars: 5,
      again: true,
      comment: 'Dịch vụ tốt',
      scores: { skill: 4, attitude: 3, punctuality: 2, hygiene: 1 },
    })
    await cards
      .last()
      .getByRole('group', { name: 'Đánh giá chung' })
      .getByRole('button', { name: '3 sao' })
      .tap()
    await expect(cards.last().getByRole('button', { name: 'Gửi đánh giá' })).toBeEnabled()
  })
}
