import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.hiddenNavAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))))
for(const mode of ['document','open','closed']){
  for(const scenario of ['initial-desktop','initial-mobile','hide-desktop','hide-mobile','resize-desktop','resize-mobile']){
    test('Vue responsive menu ignores unmeasurable widths in '+mode+' ('+scenario+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/nav-menu-hidden-width.html?'+new URLSearchParams({mode,scenario}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const initial=scenario.startsWith('initial-'),startMobile=scenario.includes('mobile'),resize=scenario.startsWith('resize-')
      const state=(width,mobile,mobileOpen,changes=[])=>({width,mobile,toggle:mobile,inline:mobile&&mobileOpen,mobileOpen,changes})
      try{
        await frames(page)
        if(!initial){
          await expect.poll(()=>read(page)).toEqual(state(startMobile?400:900,startMobile,true))
          await page.evaluate(()=>window.hiddenNavAudit.hide())
          await frames(page)
        }
        const hidden=state(0,!initial&&startMobile,true)
        expect(await read(page)).toEqual(hidden)
        if(resize){
          await page.evaluate(()=>window.hiddenNavAudit.resize())
          await frames(page)
          expect(await read(page)).toEqual(hidden)
        }
        await page.evaluate(()=>window.hiddenNavAudit.show())
        const mobile=resize?!startMobile:startMobile
        await expect.poll(()=>read(page)).toEqual(state(mobile?400:900,mobile,!resize,resize?[false]:[]))
        await frames(page)
        expect(await read(page)).toEqual(state(mobile?400:900,mobile,!resize,resize?[false]:[]))
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.hiddenNavAudit.destroy())}
    })
  }
}
