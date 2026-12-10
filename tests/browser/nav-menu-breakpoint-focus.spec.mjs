import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.breakpointAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const mode of ['document','open','closed']){
  const cases=[
    ...['to-mobile','to-desktop'].flatMap(direction=>['normal','brand','outside','application'].map(action=>({direction,action,drawer:false}))),
    {direction:'to-desktop',action:'normal',drawer:true}
  ]
  for(const {direction,action,drawer} of cases){
    test('Vue nav breakpoint focus in '+mode+' ('+direction+', '+action+', drawer='+drawer+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/nav-menu-breakpoint-focus.html?'+new URLSearchParams({mode,direction,action,drawer:String(drawer)}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const mobile=direction==='to-mobile'
      try{
        await expect.poll(()=>page.evaluate(()=>window.breakpointAudit.ready())).toBe(true)
        await page.evaluate(()=>window.breakpointAudit.prepare())
        expect(await read(page)).toMatchObject({
          mobile:!mobile,focus:action==='brand'?'Brand':action==='outside'?'Outside':'Entry target'
        })
        await page.evaluate(()=>window.breakpointAudit.transition())
        const expected={mobile,focus:action==='brand'?'Brand':action==='outside'||action==='application'?'Outside':mobile?'Toggle':'Products',
          open:null,mobileOpen:false,modal:false,scrollRestored:true}
        await expect.poll(()=>read(page)).toEqual(expected)
        await frames(page)
        expect(await read(page)).toEqual(expected)
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.breakpointAudit.destroy())}
    })
  }
}
