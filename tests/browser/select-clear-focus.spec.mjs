import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.clearFocusAudit.read())
for(const mode of ['document','open','closed']){
  for(const scenario of ['clear','cascade-clear','empty']){
    const handoffs=scenario==='empty'?['none','local','outer','reopen','destroy']:['none','inside','local','outer','destroy']
    for(const handoff of handoffs){
      test('Vue select preserves '+handoff+' focus on '+scenario+' in '+mode,async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
        await page.goto('/tests/browser/select-clear-focus.html')
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        await page.evaluate(args=>window.mountClearFocus(args),{mode,scenario,handoff})
        try{
          await page.evaluate(()=>window.clearFocusAudit.prepare())
          if(scenario==='empty'){
            await expect.poll(async()=>(await read(page)).open).toBe(true)
            await page.keyboard.press('Home')
            await expect.poll(async()=>(await read(page)).focus).toBe('empty')
          }else await expect.poll(async()=>(await read(page)).focus).toBe('clear')
          await page.evaluate(()=>window.clearFocusAudit.arm())
          await page.keyboard.press('Enter')
          const reopened=handoff==='reopen',destroyed=handoff==='destroy'
          const expected={focus:handoff==='none'?'trigger':destroyed?'other':reopened?'empty':handoff,
            open:reopened,opens:scenario==='empty'?(reopened?2:1):0,
            closes:scenario==='empty'&&!destroyed?1:0,calls:handoff==='none'?0:1,
            updates:[null],changes:[null],value:null,mounted:!destroyed,destroyed,clearVisible:false}
          await expect.poll(()=>read(page)).toEqual(expected)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          expect(await read(page)).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.clearFocusAudit?.destroy())}
      })
    }
  }
}
