import {test,expect} from './coverage-fixture.mjs'

async function geometry(list, name){
  return list.evaluate((element,name)=>{
    const row=[...element.querySelectorAll('[role=option]')].find(row=>row.textContent.trim()===name)
    if(!row)return null
    const style=element.ownerDocument.defaultView.getComputedStyle(element)
    const top=element.getBoundingClientRect().top+element.clientTop
    const rect=row.getBoundingClientRect()
    const before=parseFloat(style.paddingTop),after=parseFloat(style.paddingBottom)
    return {
      startGap:rect.top-top-before,
      endGap:top+element.clientHeight-after-rect.bottom,
      remaining:element.scrollHeight-element.scrollTop-element.clientHeight,
      scroll:element.scrollTop,
      count:element.querySelectorAll('[role=option]').length,
    }
  },name)
}
for(const nullable of [false,true]){
  for(const [top,bottom] of [[0,0],[4,4],[2,10],[7.5,2.25]]){
    test(`virtual typeahead (nullable=${nullable}, padding=${top}/${bottom}) reveals the full first and last options`,async({page})=>{
      await page.goto('/tests/browser/select-virtual-padding.html?nullable='+nullable+'&top='+top+'&bottom='+bottom)
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const trigger=page.getByRole('combobox'),list=page.getByRole('listbox')
      await trigger.click()
      const first=list.getByRole('option',{name:nullable?'No selection':'Row 0',exact:true})
      await expect(first).toBeFocused()
      await page.keyboard.press('End')
      const last=list.getByRole('option',{name:'Row 9999',exact:true})
      await expect(last).toBeFocused()
      await expect.poll(async()=>{
        const result=await geometry(list,'Row 9999')
        return !!result&&result.startGap>=-1&&result.endGap>=-1&&result.remaining<=1&&result.count<80
      }).toBe(true)
      await expect(trigger).toHaveAttribute('aria-activedescendant',await last.getAttribute('id'))
      await page.keyboard.press('ArrowUp')
      await expect(list.getByRole('option',{name:'Row 9998',exact:true})).toBeFocused()
      await page.keyboard.press('Home')
      await expect(first).toBeFocused()
      await expect.poll(async()=>{
        const result=await geometry(list,nullable?'No selection':'Row 0')
        return !!result&&result.startGap>=-1&&result.endGap>=-1&&result.scroll===0&&result.count<80
      }).toBe(true)
      await page.keyboard.press('End')
      await expect(last).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(trigger).toHaveAttribute('aria-expanded','false')
      expect(await page.evaluate(()=>window.paddingAudit.selected())).toBe(9999)
    })
  }
}
