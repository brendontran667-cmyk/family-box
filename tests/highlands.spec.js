import { test, expect } from '@playwright/test'
import { settings, publicConfig } from '../backend/business.js'
import { database } from './db.mjs'

for (const width of [320, 390, 768, 1440])
  test('Highlands homepage, real controls and four languages at ' + width, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      isMobile: width < 760,
      hasTouch: width < 760,
      permissions: ['geolocation'],
      geolocation: { latitude: 12.67, longitude: 108.05 },
    })
    const c = publicConfig(await settings(database()))
    c.services.forEach((s) => (s.featured = true))
    c.brand = 'TN Spa & Beauty'
    c.managedStaff = true
    c.firebase = {
      apiKey: 'local-test-key',
      projectId: 'tn-spa-bmt-667',
      appId: 'test',
      authDomain: 'tn-spa-bmt-667.firebaseapp.com',
    }
    c.spas = [
      {
        id: 0,
        lat: 12.68,
        lng: 108.05,
        name: 'Spa test',
        address: 'Test',
        area: c.areas[0].id,
        services: [0],
        open: '08:00',
        close: '20:00',
      },
    ]
    await page.route('**/catalog', (r) => r.fulfill({ json: c }))
    await page.route('**/catalog?showcase=1', (r) =>
      r.fulfill({
        json: {
          offers: [{ code: 'SAMPLE', type: 'percent', value: 8 }],
          ratings: { 0: { total: 9, count: 2 } },
          reviews: [{ stars: 5, text: 'Test review' }],
        },
      }),
    )
    await page.route('**/availability', (r) =>
      r.fulfill({
        json: {
          version: c.version,
          slots: [
            {
              hour: '15:00',
              options: [{ techId: 1, name: 'Test therapist', spaId: null, count: 1, rating: 5 }],
            },
          ],
        },
      }),
    )
    await page.goto('./')
    await expect(page.locator('h1')).toContainText('Chạm vào')
    await expect(page.locator('.expert')).toContainText('15:00')
    await expect(page.locator('.ticket')).toContainText('SAMPLE')
    await expect(page.locator('blockquote')).toContainText('Test review')
    await page.getByText('Xem khoảng cách', { exact: true }).click()
    await expect(page.locator('.venue-card')).toContainText('1.1 km')
    await expect(page.locator('.venue-card')).toContainText('4.5/5')
    for (const lang of ['en', 'ko', 'zh-CN', 'vi']) {
      await page.locator('.locale-picker select').selectOption(lang)
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
    await page.locator('.expert').click()
    await expect(page.getByRole('dialog')).toContainText('Test therapist')
    await page.keyboard.press('Escape')
    await page.locator('.featured-head button').click()
    await expect(page.getByRole('searchbox')).toBeVisible()
    await page.locator('.begin').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.context().close()
  })

for (const width of [390,1440])test('3A visual preview matches customer page and restores original pixels '+width,async({page,baseURL})=>{
 test.skip(!baseURL?.startsWith('http://127.0.0.1:5188'))
 const c=publicConfig(await settings(database()))
 await page.setViewportSize({width,height:920})
 await page.route('**/catalog',r=>r.fulfill({json:c}))
 await page.route('**/preview-host',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><iframe style="border:0;width:100%;height:920px" src="/?tnPreview=1"></iframe>'}))
 await page.goto('./')
 await page.locator('.begin').waitFor()
 await page.evaluate(()=>document.fonts.ready)
 const capture=async loc=>{
 await loc.evaluate(async el=>{
 await document.fonts.ready
 const url=getComputedStyle(el,'::before').backgroundImage.match(/url\("([^"]+)"\)/)?.[1]
 if(url){const img=new Image();img.src=url;await img.decode()}
 })
 return loc.screenshot({animations:'disabled'})
 }
 const difference=async(a,b)=>page.evaluate(async images=>{
 const [one,two]=await Promise.all(images.map(async src=>{
 const img=new Image();img.src='data:image/png;base64,'+src;await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=img.width;canvas.height=img.height
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,img.width,img.height)
 }))
 if(one.width!==two.width||one.height!==two.height)return 1
 let count=0
 for(let i=0;i<one.data.length;i+=4)if([0,1,2].some(k=>Math.abs(one.data[i+k]-two.data[i+k])>24))count++
 return count/(one.width*one.height)
 },[a,b].map(x=>x.toString('base64')))
 const original=await capture(page.locator('.home-cover'))
 await page.goto('/preview-host')
 const child=page.frameLocator('iframe')
 await expect(child.locator('#root')).toHaveAttribute('inert','')
 const send=theme=>page.evaluate(data=>document.querySelector('iframe').contentWindow.postMessage(data,location.origin),{type:'tn:preview',brand:c.brand,theme})
 const hero=child.locator('.home-cover')
 await hero.evaluate(()=>document.fonts.ready)
 expect(await difference(await capture(hero),original)).toBeLessThan(0.01)
 await send({...c.theme,ctaTitle:'Thử giao diện',locationVisible:false,background:'#121212'})
 await expect(child.locator('.begin')).toContainText('Thử giao diện')
 await expect(child.locator('.home-location')).toHaveCount(0)
 expect(await difference(await capture(hero),original)).toBeGreaterThan(0.01)
 await send(c.theme)
 await expect(child.locator('.home-location')).toBeVisible()
 expect(await difference(await capture(hero),original)).toBeLessThan(0.01)
})
