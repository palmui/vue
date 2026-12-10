import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.dragAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const strings=value=>(Array.isArray(value)?value:[value]).map(String)

for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
]){
  test('Vue '+variant+' retires a failed pointer capture (multi='+multi+')',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
    await page.goto('/tests/browser/slider-drag-ownership.html?'+new URLSearchParams({variant,multi:String(multi),policy:'accept'}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const root=page.locator(variant==='elastic'?'.palm-ui-slider':'.palm-ui-slider-track__axis')
    const rail=page.locator(variant==='elastic'?'.palm-ui-slider':'.palm-ui-slider-track__rail')
    const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
    const initial=multi?[25,75]:25,proposed=multi?[45,75]:45
    const state=(model,updates=[],commits=[])=>({model,updates,commits,active:false,inputs:strings(model),submitted:strings(model)})
    try{
      expect(await read(page)).toEqual(state(initial))
      // Establish that the actual browser rejects an inactive pointer ID.
      const id=999999
      expect(await root.evaluate((el,id)=>{
        try{el.setPointerCapture(id);return 'unexpected success'}catch(error){return error.name}
      },id)).toBe('NotFoundError')
      await root.evaluate((el,id)=>{
        const rect=el.getBoundingClientRect()
        el.dispatchEvent(new PointerEvent('pointerdown',{
          bubbles:true,cancelable:true,isPrimary:true,pointerType:'mouse',pointerId:id,
          button:0,buttons:1,clientX:rect.left+rect.width*.25,clientY:rect.top+rect.height/2
        }))
      },id)
      await frames(page)
      expect(await read(page)).toEqual(state(initial))
      expect(await root.evaluate((el,id)=>el.hasPointerCapture(id),id)).toBe(false)
      // No subsequent event for the failed pointer can update or commit.
      await root.evaluate((el,id)=>{
        const rect=el.getBoundingClientRect()
        for(const type of ['pointermove','pointerup'])el.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,isPrimary:true,pointerType:'mouse',pointerId:id,
          button:0,buttons:type==='pointerup'?0:1,clientX:rect.left+rect.width*.9,clientY:rect.top+rect.height/2
        }))
      },id)
      await frames(page)
      expect(await read(page)).toEqual(state(initial))
      expect(errors).toEqual([])
      // A genuine subsequent pointer action must still work.
      const box=await rail.boundingBox()
      expect(box?.width).toBeGreaterThan(60)
      expect(box?.height).toBeGreaterThan(0)
      const point={x:box.x+box.width*.45,y:box.y+box.height/2}
      expect(await rail.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),point)).toBe(true)
      await page.mouse.click(point.x,point.y)
      await expect(input).toBeFocused()
      await expect.poll(()=>read(page)).toEqual(state(proposed,[proposed],[proposed]))
      await frames(page)
      expect(await read(page)).toEqual(state(proposed,[proposed],[proposed]))
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.dragAudit.destroy())}
  })
}
