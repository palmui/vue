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
        const initial=await sample(page)
        const offset=initial.top-initial.anchorTop
        const margin=12
        // The opening alignment is the reference. Temporary viewport clamps
        // must not accumulate into a different offset or permanent height cap.
        const positioned=(state,anchorTop,viewport)=>{
          if(!state||!withinViewport(state))return false
          const height=Math.min(initial.height,viewport*.6)
          const top=Math.max(margin,Math.min(anchorTop+offset,viewport-margin-height))
          return Math.abs(state.anchorTop-anchorTop)<=1&&state.viewport===viewport
            &&Math.abs(state.height-height)<=1.5&&Math.abs(state.top-top)<=1.5
            &&Math.abs(state.scroll-1000)<=1
        }
        await list.evaluate(element=>{element.scrollTop=1000})
        await expect.poll(async()=>positioned(await sample(page),initial.anchorTop,650)).toBe(true)
        for(const height of [800,440,650]){
          await page.setViewportSize({width:700,height})
          await expect.poll(async()=>positioned(await sample(page),initial.anchorTop,height)).toBe(true)
          await frames(page)
          expect(positioned(await sample(page),initial.anchorTop,height)).toBe(true)
        }
        // Move downward first by changing the anchor itself; this leaves
        // the upper margin even for the final selected option.
        await page.evaluate(()=>{document.querySelector('#app').style.top='280px'})
        await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
        await expect.poll(async()=>positioned(await sample(page),initial.anchorTop+40,650)).toBe(true)
        // Then drive real page scrolling in both directions. The original
        // offset is restored even if the popup temporarily reaches a margin.
        for(const scroll of [80,0]){
          await page.evaluate(scroll=>window.scrollTo(0,scroll),scroll)
          await expect.poll(async()=>positioned(await sample(page),initial.anchorTop+40-scroll,650)).toBe(true)
        }
        await page.evaluate(()=>{document.querySelector('#app').style.top='240px';window.dispatchEvent(new Event('resize'))})
        await expect.poll(async()=>positioned(await sample(page),initial.anchorTop,650)).toBe(true)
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
