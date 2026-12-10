import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.paginationAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const mode of ['document','open','closed']){
  for(const scenario of ['keyboard','keyboard-end','last-click']){
    for(const handoff of ['none','local','outer']){
      test('Vue pagination preserves '+handoff+' focus in '+mode+' ('+scenario+')',async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        await page.goto('/tests/browser/pagination-focus-ownership.html?'+new URLSearchParams({mode,scenario,handoff}))
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        try{
          await page.evaluate(()=>window.paginationAudit.prepare())
          const start=scenario==='last-click'?19:4
          expect(await read(page)).toEqual({focus:scenario==='last-click'?'initial':'page',
            page:start,changes:[],status:'Page '+start+' of 20',current:start,nextDisabled:false})
          await page.keyboard.press({keyboard:'ArrowRight','keyboard-end':'End','last-click':'Enter'}[scenario])
          const target=scenario==='keyboard'?5:20
          const expected={focus:handoff==='none'?'page':handoff,page:target,changes:[target],
            status:'Page '+target+' of 20',current:target,nextDisabled:target===20}
          await expect.poll(()=>read(page)).toEqual(expected)
          await frames(page)
          expect(await read(page)).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.paginationAudit.destroy())}
      })
    }
  }
}
