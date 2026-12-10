import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.mixedInputAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
])for(const mode of ['nested','same','aba','return-initial','return-after-two','keyboard-drag','rejected-drag','same-drag','drag']){
  test('Vue '+variant+' preserves discrete input ownership ('+mode+', multi='+multi+')',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/slider-mixed-input.html?'+new URLSearchParams({variant,multi:String(multi),mode}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
    const rail=page.locator(variant==='elastic'?'.palm-ui-slider':'.palm-ui-slider-track__rail')
    const value=n=>multi?[n,75]:n
    const state=(n,updates=[],commits=[],active=false)=>{
      const values=(multi?[n,75]:[n]).map(String)
      return {model:value(n),updates:updates.map(value),commits:commits.map(value),
        inputs:values,submitted:values,active,captured:active}
    }
    const verify=async expected=>{
      await expect.poll(()=>read(page)).toEqual(expected)
      await frames(page)
      expect(await read(page)).toEqual(expected)
    }
    const press=async()=>{
      await input.focus()
      await expect(input).toBeFocused()
      await page.keyboard.press('ArrowRight')
    }
    try{
      await verify(state(25))
      let n,updates,commits
      if(['nested','same','aba','return-initial','return-after-two'].includes(mode)){
        // The first action is trusted keyboard input. Its callback may
        // synchronously dispatch subsequent native input events.
        await press()
        const returns=mode==='return-initial'||mode==='return-after-two'
        n=returns?25:mode==='nested'?60:30
        updates=mode==='return-initial'?[30,25]:mode==='return-after-two'?[30,60,25]:
          mode==='nested'?[30,60]:mode==='aba'?[30,60,30]:[30]
        commits=[n]
      }else{
        const box=await rail.boundingBox()
        expect(box?.width).toBeGreaterThan(60)
        expect(box?.height).toBeGreaterThan(0)
        const thumb=variant==='track'?await page.locator('.palm-ui-slider-track__thumb').first().boundingBox():null
        const x=thumb?thumb.x+thumb.width/2:box.x+box.width*.25
        const y=thumb?thumb.y+thumb.height/2:box.y+box.height/2
        await page.mouse.move(x,y)
        await page.mouse.down()
        await expect(input).toBeFocused()
        await verify(state(25,[],[],true))
        await page.mouse.move(x+box.width*.1,y)
        await verify(state(35,[35],[],true))
        if(mode==='keyboard-drag'||mode==='rejected-drag'){
          await page.keyboard.press('ArrowRight')
          n=mode==='rejected-drag'?35:40
          updates=[35,40]
          commits=mode==='rejected-drag'?[]:[40]
          await verify(state(n,updates,commits))
        }else{
          if(mode==='same-drag'){
            await page.evaluate(()=>window.mixedInputAudit.native(35))
            await verify(state(35,[35],[],true))
          }
          n=45;updates=[35,45];commits=[45]
        }
        await page.mouse.move(x+box.width*.2,y)
        await page.mouse.up()
      }
      await verify(state(n,updates,commits))
      await press()
      await verify(state(n+5,[...updates,n+5],[...commits,n+5]))
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.mixedInputAudit.destroy())}
  })
}
