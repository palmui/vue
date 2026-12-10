import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.paginationNestedAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const cases={
  same:[5,[5]],return:[4,[5,4]],aba:[5,[5,4,5]],reject:[4,[5]],
  'uncontrolled-same':[5,[5]],'uncontrolled-return':[4,[5,4]],ordinary:[5,[5]]
}
for(const mode of ['document','open','closed']){
  for(const [scenario,[current,changes]] of Object.entries(cases)){
    test('Vue pagination nested '+scenario+' in '+mode,async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/pagination-nested-selection.html?'+new URLSearchParams({mode,scenario}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const state=(current,changes)=>({current,status:'Page '+current+' of 20',changes})
      try{
        expect(await read(page)).toEqual(state(4,[]))
        await page.evaluate(()=>window.paginationNestedAudit.select(5))
        await expect.poll(()=>read(page)).toEqual(state(current,changes))
        await frames(page)
        expect(await read(page)).toEqual(state(current,changes))
        if(scenario==='reject'){
          await page.evaluate(()=>window.paginationNestedAudit.select(5))
          await expect.poll(()=>read(page)).toEqual(state(4,[5,5]))
          await frames(page)
          expect(await read(page)).toEqual(state(4,[5,5]))
        }
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.paginationNestedAudit.destroy())}
    })
  }
}
