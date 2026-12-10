import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.lockAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
])for(const policy of ['fieldset','accept']){
  test('Vue '+variant+' drag respects '+policy+' (multi='+multi+')',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/slider-inherited-lock.html?'+new URLSearchParams({variant,multi:String(multi),policy}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
    const rail=page.locator(variant==='elastic'?'.palm-ui-slider':'.palm-ui-slider-track__rail')
    const value=n=>multi?[n,75]:n
    const state=(n,updates=[],commits=[],active=false,locked=false)=>{
      const values=(multi?[n,75]:[n]).map(String)
      return {model:value(n),updates,commits,inputs:values,disabled:values.map(()=>locked),
        submitted:locked?[]:values,active,captured:active}
    }
    const verify=async expected=>{
      await expect.poll(()=>read(page)).toEqual(expected)
      await frames(page)
      expect(await read(page)).toEqual(expected)
    }
    const start=async n=>{
      const box=await rail.boundingBox()
      expect(box?.width).toBeGreaterThan(60)
      expect(box?.height).toBeGreaterThan(0)
      const thumb=variant==='track'?await page.locator('.palm-ui-slider-track__thumb').first().boundingBox():null
      const x=thumb?thumb.x+thumb.width/2:box.x+box.width*n/100
      const y=thumb?thumb.y+thumb.height/2:box.y+box.height/2
      await page.mouse.move(x,y)
      await page.mouse.down()
      await expect(input).toBeFocused()
      await expect.poll(async()=>{const s=await read(page);return {active:s.active,captured:s.captured}}).toEqual({active:true,captured:true})
      return ratio=>page.mouse.move(x+box.width*ratio,y)
    }
    try{
      await verify(state(25))
      const move=await start(25)
      await move(.1)
      const accepted=policy==='accept'
      await verify(state(35,[value(35)],[],accepted,!accepted))
      // Unlock while the original pointer is still down. The retired
      // gesture must not resume merely because the form is enabled again.
      await page.evaluate(()=>window.lockAudit.unlock())
      await verify(state(35,[value(35)],[],accepted))
      await move(.2)
      await page.mouse.up()
      const n=accepted?45:35
      const updates=accepted?[value(35),value(45)]:[value(35)]
      const commits=accepted?[value(45)]:[]
      await verify(state(n,updates,commits))
      // A fresh trusted pointer action is still accepted.
      const again=await start(n)
      await again(.05)
      await page.mouse.up()
      await verify(state(n+5,[...updates,value(n+5)],[...commits,value(n+5)]))
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.lockAudit.destroy())}
  })
}
