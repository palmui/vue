import {test,expect} from './coverage-fixture.mjs'

async function snapshot(list,nullable){
  return list.evaluate((element,nullable)=>{
    const rows=[...element.querySelectorAll('[data-option-index]')]
    const height=rows[0]?.getBoundingClientRect().height
    if(!height||height<=0)return null
    const padding=Number.parseFloat(element.ownerDocument.defaultView.getComputedStyle(element).paddingTop)||0
    const top=element.getBoundingClientRect().top+element.clientTop
    const scroll=element.scrollTop,viewport=element.clientHeight
    const positions=new Map(rows.map(row=>[Number(row.dataset.optionIndex),row.getBoundingClientRect()]))
    const expected=[]
    for(let i=0;i<10000;i++){
      const offset=padding+(i+(nullable?1:0))*height
      if(offset+height>scroll&&offset<scroll+viewport)expected.push(i)
    }
    const missing=expected.filter(i=>!positions.has(i))
    const misplaced=expected.filter(i=>{
      const rect=positions.get(i)
      return rect&&Math.abs(rect.top-top+scroll-(padding+(i+(nullable?1:0))*height))>0.25
    })
    return {height,viewport,scroll,missing,misplaced,count:rows.length,expected:expected.length}
  },nullable)
}
for(const native of [true,false]){
  for(const nullable of [false,true]){
    test('virtual typeahead covers a resized viewport with ResizeObserver='+native+', nullable='+nullable,async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
      if(!native)await page.addInitScript(()=>Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true}))
      await page.setViewportSize({width:640,height:320})
      await page.goto('/tests/browser/select-resize-fallback.html?mode=virtual&nullable='+nullable)
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const trigger=page.getByRole('combobox',{name:'Virtual resize'}),list=page.getByRole('listbox')
      await trigger.click()
      await expect(list.getByRole('option',{name:'Row 0',exact:true})).toBeAttached()
      const valid=state=>!!state&&state.expected>0&&state.missing.length===0&&state.misplaced.length===0&&state.count<80
      const first=await snapshot(list,nullable)
      expect(first.height).toBeGreaterThan(0)
      const position=4+(100+(nullable?1:0))*first.height+8
      await list.evaluate((element,position)=>{element.scrollTop=position},position)
      await expect.poll(async()=>{
        const state=await snapshot(list,nullable)
        return valid(state)&&Math.abs(state.scroll-position)<=1
      }).toBe(true)
      const small=await snapshot(list,nullable)
      for(const height of [900,320,900]){
        await page.setViewportSize({width:640,height})
        await expect.poll(async()=>{
          const state=await snapshot(list,nullable)
          return valid(state)&&Math.abs(state.scroll-position)<=1
            &&(height===900?state.viewport>small.viewport+100:Math.abs(state.viewport-small.viewport)<=1)
        }).toBe(true)
      }
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded','false')
      await expect(list).toHaveCount(0)
      await page.setViewportSize({width:640,height:320})
      await trigger.click()
      await expect.poll(async()=>valid(await snapshot(list,nullable))).toBe(true)
      expect(await page.evaluate(()=>window.resizeAudit.selected())).toBeNull()
      await page.evaluate(()=>window.resizeAudit.destroy())
      await page.setViewportSize({width:640,height:900})
      await expect(trigger).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }
}
