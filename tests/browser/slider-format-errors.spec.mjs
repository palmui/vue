import {test,expect} from './coverage-fixture.mjs'
const read=page=>page.evaluate(()=>window.formatFailureAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))

for(const multi of [false,true])for(const stage of ['value','summary','mark'])for(const mode of ['mount','keyboard','drag']){
  test('Vue track recovers from '+stage+' failure during '+mode+' (multi='+multi+')',async({page})=>{
    const unexpected=[]
    page.on('pageerror',error=>unexpected.push(error.message))
    await page.goto('/tests/browser/slider-format-errors.html?'+new URLSearchParams({multi:String(multi),stage,mode}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
    const value=n=>multi?[n,75]:n
    const state=(n,updates=[],commits=[],failed=false,errors=[])=>{
      const values=multi?[n,75]:[n],strings=values.map(String)
      const labels=values.map(v=>failed&&stage!=='mark'?String(v):v+' units')
      return {model:value(n),updates,commits,errors,inputs:strings,aria:labels,bubbles:labels,
        marks:stage==='mark'?(failed?['0','50','100']:['0 units','50 units','100 units']):[],
        summary:failed&&stage!=='mark'?values.join(' – '):values.join(' / '),
        submitted:strings,active:false,captured:false}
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
      if(mode==='mount'){
        await verify(state(25,[],[],true,[true]))
        await page.evaluate(()=>window.formatFailureAudit.recover())
        await verify(state(25,[],[],false,[true]))
        await press()
        await verify(state(30,[value(30)],[value(30)],false,[true]))
      }else if(mode==='keyboard'){
        await verify(state(25))
        await press()
        await verify(state(30,[value(30)],[],true,[true]))
        await page.evaluate(()=>window.formatFailureAudit.recover())
        await verify(state(30,[value(30)],[],false,[true]))
        await press()
        await verify(state(35,[value(30),value(35)],[value(35)],false,[true]))
      }else{
        await verify(state(25))
        const rail=await page.locator('.palm-ui-slider-track__rail').boundingBox()
        const thumb=await page.locator('.palm-ui-slider-track__thumb').first().boundingBox()
        expect(rail?.width).toBeGreaterThan(60)
        expect(thumb?.width).toBeGreaterThan(0)
        const x=thumb.x+thumb.width/2,y=thumb.y+thumb.height/2
        await page.mouse.move(x,y)
        await page.mouse.down()
        await expect(input).toBeFocused()
        await expect.poll(async()=>{const s=await read(page);return {active:s.active,captured:s.captured}}).toEqual({active:true,captured:true})
        await page.mouse.move(x+rail.width*.1,y)
        await verify(state(35,[value(35)],[],true,[true]))
        await page.mouse.move(x+rail.width*.2,y)
        await page.mouse.up()
        await verify(state(35,[value(35)],[],true,[true]))
        await page.evaluate(()=>window.formatFailureAudit.recover())
        await verify(state(35,[value(35)],[],false,[true]))
        await press()
        await verify(state(40,[value(35),value(40)],[value(40)],false,[true]))
      }
      expect(unexpected).toEqual([])
    }finally{await page.evaluate(()=>window.formatFailureAudit.destroy())}
  })
}
