import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.sliderAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const strings=value=>(Array.isArray(value)?value:[value]).map(String)

for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
]){
  for(const policy of ['replace','reject']){
    test('controlled '+variant+' slider does not commit a '+policy+'ed proposal (multi='+multi+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/slider-controlled-commit.html?'+new URLSearchParams({variant,multi:String(multi),policy}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
      const initial=multi?[25,75]:25
      const proposed=multi?[30,75]:30
      const authoritative=policy==='replace'?(multi?[40,75]:80):initial
      const next=policy==='replace'?(multi?[45,75]:85):proposed
      const state=(model,updates,commits)=>({model,updates,commits,inputs:strings(model),submitted:strings(model)})
      try{
        expect(await read(page)).toEqual(state(initial,[],[]))
        await input.focus()
        await expect(input).toBeFocused()
        await page.keyboard.press('ArrowRight')
        const rejected=state(authoritative,[proposed],[])
        await expect.poll(()=>read(page)).toEqual(rejected)
        await frames(page)
        expect(await read(page)).toEqual(rejected)
        // The next ordinary interaction is accepted and commits exactly once.
        await page.keyboard.press('ArrowRight')
        const recovered=state(next,[proposed,next],[next])
        await expect.poll(()=>read(page)).toEqual(recovered)
        await frames(page)
        expect(await read(page)).toEqual(recovered)
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.sliderAudit.destroy())}
    })
  }
}
