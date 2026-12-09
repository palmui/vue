import {test,expect} from './coverage-fixture.mjs'

async function snapshot(list,nullable){
  return list.evaluate((element,nullable)=>{
    // The fixture requests 32px rows; its 21px line and 8px vertical
    // padding fit inside that height. Neither height nor identity comes
    // from the virtualizer's own computed window or data attributes.
    const height=32,padding=4,size=10000+(nullable?1:0)
    const rows=[...element.querySelectorAll('[role=option]')]
    const top=element.getBoundingClientRect().top+element.clientTop
    const scroll=element.scrollTop,viewport=element.clientHeight
    const positions=new Map(),ids=new Set(),identityErrors=[],misplaced=[]
    let emptyCount=0
    for(const row of rows){
      const label=row.textContent.trim(),match=/^Row (\d+)$/.exec(label),rect=row.getBoundingClientRect()
      if(!row.id||ids.has(row.id)||row.getAttribute('aria-setsize')!==String(size))identityErrors.push(label)
      ids.add(row.id)
      if(label==='No selection'){
        emptyCount++
        if(!nullable||emptyCount>1||row.getAttribute('aria-posinset')!=='1')identityErrors.push(label)
        if(Math.abs(rect.height-height)>0.25||Math.abs(rect.top-top+scroll-padding)>0.25)misplaced.push(label)
        continue
      }
      const index=match?Number(match[1]):-1
      if(index<0||index>=10000||label!=='Row '+index||positions.has(index)){
        identityErrors.push(label)
        continue
      }
      if(row.getAttribute('aria-posinset')!==String(index+1+(nullable?1:0)))identityErrors.push(label)
      positions.set(index,rect)
      const offset=padding+(index+(nullable?1:0))*height
      if(Math.abs(rect.height-height)>0.25||Math.abs(rect.top-top+scroll-offset)>0.25)misplaced.push(index)
    }
    const expected=[]
    for(let i=0;i<10000;i++){
      const offset=padding+(i+(nullable?1:0))*height
      if(offset+height>scroll&&offset<scroll+viewport)expected.push(i)
    }
    if(nullable&&padding+height>scroll&&padding<scroll+viewport&&emptyCount!==1)identityErrors.push('Missing empty option')
    return {viewport,scroll,missing:expected.filter(i=>!positions.has(i)),misplaced,identityErrors,
      count:rows.length,expected:expected.length}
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
      const valid=state=>!!state&&state.expected>0&&state.missing.length===0&&state.misplaced.length===0&&state.identityErrors.length===0&&state.count<80
      await expect.poll(async()=>valid(await snapshot(list,nullable))).toBe(true)
      const position=4+(100+(nullable?1:0))*32+8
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
