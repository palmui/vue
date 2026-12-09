import {test,expect} from './coverage-fixture.mjs'

async function sample(page){
  return page.evaluate(()=>{
    const anchor=document.querySelector('#app .palm-ui-selectbox-trigger')
    const popup=document.querySelector('#app .palm-ui-selectbox-dropdown')
    const list=popup?.querySelector('[role=listbox]')
    const selected=list?.querySelector('[aria-selected=true]')
    if(!anchor||!popup||!list||!selected)return null
    const a=anchor.getBoundingClientRect(),b=popup.getBoundingClientRect(),c=selected.getBoundingClientRect()
    return {anchorTop:a.top,top:b.top,bottom:b.bottom,height:b.height,scroll:list.scrollTop,
      error:Math.abs(a.top+a.height/2-c.top-c.height/2),viewport:innerHeight}
  })
}
async function frames(page){
  await page.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>requestAnimationFrame(resolve))})
}
for(const native of [true,false]){
  for(const index of [0,25,119,null]){
    const virtual=index===null
    test('typeahead preserves manual scroll after initial alignment (ResizeObserver='+native+', selected='+index+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
      if(!native)await page.addInitScript(()=>Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true}))
      await page.setViewportSize({width:700,height:650})
      await page.goto('/tests/browser/select-popup-alignment.html?virtual='+virtual+'&index='+index)
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const trigger=page.getByRole('combobox',{name:'Aligned select'}),list=page.getByRole('listbox')
      const selected=list.getByRole('option',{name:virtual?'No selection':'Row '+index,exact:true})
      const withinViewport=state=>!!state&&state.top>=-1&&state.bottom<=state.viewport+1
      try{
        await trigger.click()
        await expect(selected).toBeFocused()
        await expect.poll(async()=>{const state=await sample(page);return withinViewport(state)&&state.error<=3}).toBe(true)
        await list.evaluate(element=>{element.scrollTop=1000})
        await expect.poll(async()=>Math.abs((await sample(page))?.scroll-1000)).toBeLessThanOrEqual(1)
        for(const height of [800,440,650]){
          await page.setViewportSize({width:700,height})
          await frames(page)
          const state=await sample(page)
          expect(withinViewport(state)).toBe(true)
          expect(Math.abs(state.scroll-1000)).toBeLessThanOrEqual(1)
        }
        const before=await sample(page)
        await page.evaluate(()=>window.scrollTo(0,40))
        await expect.poll(async()=>Math.abs((await sample(page))?.anchorTop-(before.anchorTop-40))).toBeLessThanOrEqual(1)
        await frames(page)
        const moved=await sample(page)
        expect(withinViewport(moved)).toBe(true)
        expect(Math.abs(moved.scroll-1000)).toBeLessThanOrEqual(1)
        expect(Math.abs(moved.top-before.top)).toBeGreaterThan(1)
        await page.keyboard.press('Escape')
        await expect(trigger).toHaveAttribute('aria-expanded','false')
        await expect(list).toHaveCount(0)
        await page.evaluate(()=>window.scrollTo(0,0))
        await trigger.click()
        await expect(selected).toBeFocused()
        await expect.poll(async()=>{const state=await sample(page);return withinViewport(state)&&state.error<=3}).toBe(true)
        expect(await page.evaluate(()=>window.alignmentAudit.selected())).toBe(index)
      }finally{await page.evaluate(()=>window.alignmentAudit.destroy())}
      expect(errors).toEqual([])
    })
  }
}
