import {test,expect} from './coverage-fixture.mjs'

const snapshot=page=>page.evaluate(()=>window.lifecycleAudit.snapshot())
const settle=page=>page.evaluate(async()=>{
  for(let i=0;i<5;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
})

for(const mode of ['document','open','closed']){
  for(const native of [true,false]){
    for(const scenario of ['initial','normal','hide-after-open']){
      test('select popup releases viewport resources ('+mode+', ResizeObserver='+native+', '+scenario+')',async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
        if(!native)await page.addInitScript(()=>Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true}))
        await page.setViewportSize({width:700,height:650})
        await page.goto('/tests/browser/select-popup-lifecycle.html')
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        await page.evaluate(args=>window.mountLifecycleSelect(args),{mode,scenario})
        try{
          await page.evaluate(()=>window.lifecycleAudit.open())
          if(scenario!=='initial'){
            await expect.poll(async()=>{
              const state=await snapshot(page)
              return state.open&&state.popup&&state.listeners>0&&state.observations>0
            }).toBe(true)
            if(scenario==='normal')await page.evaluate(()=>window.lifecycleAudit.destroy())
            else await page.evaluate(()=>window.lifecycleAudit.hide())
          }
          await expect.poll(async()=>(await snapshot(page)).destroyed).toBe(true)
          await settle(page)
          const expected={listeners:0,observations:0,closed:scenario==='normal'?0:1,
            destroyed:true,detached:true,empty:true,open:false,popup:false}
          expect(await snapshot(page)).toEqual(expected)
          await page.setViewportSize({width:760,height:700})
          await settle(page)
          expect(await snapshot(page)).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.lifecycleAudit?.finish())}
      })
    }
  }
}
