import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.commitAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const strings=value=>(Array.isArray(value)?value:[value]).map(String)

for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
]){
  for(const interaction of ['keyboard','pointer'])for(const policy of ['fieldset','bounds','disabled','readonly','destroy','accept']){
    test('controlled '+variant+' '+interaction+' commit respects '+policy+' (multi='+multi+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/slider-commit-guard.html?'+new URLSearchParams({variant,multi:String(multi),policy}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
      const initial=multi?[25,75]:25
      const amount=interaction==='keyboard'?30:45
      const proposed=multi?[amount,75]:amount
      const recovered=multi?[amount+5,75]:amount+5
      const state=(model,updates,commits,values=strings(model),locked=false,readonly=false)=>({
        model,updates,commits,inputs:values,disabled:values.map(()=>locked),
        readonly:values.map(()=>readonly),submitted:locked?[]:values
      })
      const verify=async expected=>{
        await expect.poll(()=>read(page)).toEqual(expected)
        await frames(page)
        expect(await read(page)).toEqual(expected)
      }
      try{
        expect(await read(page)).toEqual(state(initial,[],[]))
        if(interaction==='keyboard'){
          await input.focus()
          await expect(input).toBeFocused()
          await page.keyboard.press('ArrowRight')
        }else{
          const rail=page.locator(variant==='elastic'?'.palm-ui-slider':'.palm-ui-slider-track__rail')
          const box=await rail.boundingBox()
          expect(box?.width).toBeGreaterThan(60)
          expect(box?.height).toBeGreaterThan(0)
          const point={x:box.x+box.width*.45,y:box.y+box.height/2}
          expect(await rail.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),point)).toBe(true)
          await page.mouse.click(point.x,point.y)
        }
        const values=policy==='destroy'?[]:policy==='bounds'?(multi?['20','20']:['20']):strings(proposed)
        const commits=policy==='accept'?[proposed]:[]
        await verify(state(proposed,[proposed],commits,values,policy==='fieldset'||policy==='disabled',policy==='readonly'))
        if(policy==='destroy')await expect(input).toHaveCount(0)
        // Restoring availability must preserve the parent model and permit a
        // new real keyboard interaction, including after a fresh mount.
        await page.evaluate(()=>window.commitAudit.restore())
        await verify(state(proposed,[proposed],commits))
        await input.focus()
        await expect(input).toBeFocused()
        await page.keyboard.press('ArrowRight')
        await verify(state(recovered,[proposed,recovered],[...commits,recovered]))
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.commitAudit.destroy())}
    })
  }
}
