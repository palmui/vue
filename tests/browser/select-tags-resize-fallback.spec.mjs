import {test,expect} from './coverage-fixture.mjs'

async function readTags(page){
  return page.evaluate(()=>{
    const all=[...document.querySelectorAll('#app .selected-tag')]
    const visible=all.filter(tag=>!tag.hidden&&tag.getClientRects().length)
    return {total:all.length,visible:visible.length,
      labels:visible.map(tag=>tag.querySelector('.tag-label').textContent),
      counters:visible.flatMap(tag=>[...tag.querySelectorAll('.tag-overflow')].filter(counter=>!counter.hidden).map(counter=>counter.textContent)),
      rows:new Set(visible.map(tag=>tag.getBoundingClientRect().top)).size}
  })
}
for(const native of [true,false]){
  for(const initial of [true,false]){
    test('selected tags remeasure and clean up with ResizeObserver='+native+', initially selected='+initial,async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
      if(!native)await page.addInitScript(()=>Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true}))
      await page.setViewportSize({width:640,height:500})
      await page.goto('/tests/browser/select-resize-fallback.html?mode=tags&initial='+initial)
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const expected=count=>({total:6,visible:count,labels:Array.from({length:count},(_,i)=>'T'+i),counters:['+'+(6-count)],rows:1})
      if(!initial){
        await expect(page.locator('#app .selected-tags')).toHaveCount(0)
        await page.evaluate(()=>window.resizeAudit.select([0,1,2,3,4,5]))
      }
      await expect.poll(()=>readTags(page)).toEqual(expected(2))
      await page.setViewportSize({width:1000,height:500})
      await expect.poll(()=>readTags(page)).toEqual(expected(4))
      await page.setViewportSize({width:640,height:500})
      await expect.poll(()=>readTags(page)).toEqual(expected(2))
      await page.evaluate(()=>window.resizeAudit.select([]))
      await expect(page.locator('#app .selected-tags')).toHaveCount(0)
      await page.setViewportSize({width:1000,height:500})
      await page.evaluate(()=>window.resizeAudit.select([0,1,2,3,4,5]))
      await expect.poll(()=>readTags(page)).toEqual(expected(4))
      expect(await page.evaluate(()=>window.resizeAudit.selected())).toEqual([0,1,2,3,4,5])
      await page.evaluate(()=>window.resizeAudit.destroy())
      await page.setViewportSize({width:640,height:500})
      await expect(page.getByRole('combobox',{name:'Selected tags'})).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }
}
