import {test,expect} from '@playwright/test'
test.beforeEach(async({page})=>{await page.goto('/tests/browser/navigation-motion.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true')})
test('Vue tabs use shared motion and restore focus after changing focused content',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'})
 const history=page.getByRole('tab',{name:'History'})
 await page.getByRole('textbox',{name:'Field a'}).focus()
 await page.evaluate(()=>api.setTab('b'))
 await expect(history).toBeFocused()
 const panel=page.getByRole('tabpanel')
 await expect.poll(()=>panel.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.id==='palm-ui-tabs-content'))).toBe(true)
 await page.emulateMedia({reducedMotion:'reduce'})
 await expect(panel).not.toHaveAttribute('data-animating')
})
test('Vue pagination shares rolling counter lifecycle and preserves the live region',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'})
 const nav=page.locator('.palm-ui-pagination'),status=nav.getByRole('status')
 await status.evaluate(el=>el.dataset.identity='status')
 await nav.getByRole('button',{name:'Next',exact:true}).click()
 await expect(status).toHaveText('Page 5 of 12');await expect(status).toHaveAttribute('data-identity','status')
 await expect.poll(()=>nav.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.id==='palm-ui-pagination-digit'))).toBe(true)
 await page.evaluate(()=>{api.setPage(12);api.setAnimated(false)})
 await expect(status).toHaveText('Page 12 of 12')
 await expect(nav.locator('[data-pagination-digit]')).toHaveCount(2)
 await expect(nav.locator('.palm-ui-pagination__digits')).toHaveText('12')
 await expect.poll(()=>nav.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.id==='palm-ui-pagination-digit'))).toBe(false)
})

test('Vue tabs reveal the selected control after viewport resize and model changes in LTR and RTL',async({page})=>{
  const first=page.getByRole('tab',{name:'General'}),last=page.getByRole('tab',{name:'History'})
  const viewport=page.locator('.palm-ui-tabs-scroll')
  const visible=async(tab)=>tab.evaluate(el=>{
    const host=el.closest('.palm-ui-tabs-scroll'),a=host.getBoundingClientRect(),r=el.getBoundingClientRect()
    const scale=a.width/host.offsetWidth,left=a.left+host.clientLeft*scale
    return r.left>=left-1.1&&r.right<=left+host.clientWidth*scale+1.1
  })
  await page.evaluate(()=>api.setAnimated(false))
  for(const direction of ['ltr','rtl']){
    await page.evaluate(dir=>{
      const root=document.querySelector('.tabs-root')
      root.dir=dir;root.style.width='600px'
      api.setTab('b')
    },direction)
    await expect(last).toHaveAttribute('aria-selected','true')
    await page.evaluate(()=>{
      const root=document.querySelector('.tabs-root'),buttons=[...root.querySelectorAll('[role="tab"]')]
      root.style.width=(Math.max(...buttons.map(el=>el.offsetWidth))+8)+'px'
    })
    await expect.poll(()=>visible(last)).toBe(true)
    await expect.poll(()=>viewport.evaluate(el=>Math.abs(el.scrollLeft))).toBeGreaterThan(1)
    await page.evaluate(()=>api.setTab('a'))
    await expect(first).toHaveAttribute('aria-selected','true')
    await expect.poll(()=>visible(first)).toBe(true)
    await expect.poll(()=>viewport.evaluate(el=>Math.abs(el.scrollLeft))).toBeLessThanOrEqual(1)
  }
})
