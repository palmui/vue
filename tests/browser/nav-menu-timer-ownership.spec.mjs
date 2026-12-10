import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.timerAudit.read())
for(const mode of ['document','open','closed'])for(const scenario of [
  'external-open','external-aba','disabled','removed','root-focus','trigger-focus','normal-open','normal-close','destroy','detached',
]){
  test('Vue nav delayed pointer intent in '+mode+' ('+scenario+')',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/nav-menu-timer-ownership.html?'+new URLSearchParams({mode,scenario}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const leaving=['root-focus','trigger-focus','normal-close'].includes(scenario)
    const focused=['root-focus','trigger-focus'].includes(scenario)
    try{
      if(leaving)await expect.poll(()=>page.evaluate(()=>window.timerAudit.ready())).toBe(true)
      await page.clock.install()
      const now=await page.evaluate(()=>Date.now())
      await page.clock.pauseAt(new Date(now+1000))
      await page.evaluate(()=>window.timerAudit.schedule())
      await page.clock.runFor(25)
      expect(await read(page)).toEqual({open:leaving?'products':null,updates:[],panelFocused:false})
      await page.evaluate(()=>window.timerAudit.supersede())
      await page.clock.runFor(1200)
      const open=['external-open','root-focus','trigger-focus'].includes(scenario)?'products':scenario==='normal-open'?'docs':null
      const updates=scenario==='normal-open'?['docs']:scenario==='normal-close'?[null]:[]
      expect(await read(page)).toEqual({open,updates,panelFocused:focused})
      if(!['destroy','detached'].includes(scenario)){
        await page.evaluate(()=>window.timerAudit.fresh())
        await page.clock.runFor(1200)
        expect(await read(page)).toEqual({open:'other',updates:[...updates,'other'],panelFocused:false})
      }
      expect(errors).toEqual([])
    }finally{
      await page.evaluate(()=>window.timerAudit.destroy())
      await page.clock.resume()
    }
  })
}
