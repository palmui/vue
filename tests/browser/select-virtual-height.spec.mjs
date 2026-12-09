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
    const anchor=[...positions].find(([,rect])=>rect.top<=top&&rect.bottom>top)
    const missing=[],misplaced=[]
    for(let i=0;i<10000;i++){
      const offset=padding+(i+(nullable?1:0))*height
      if(offset+height<=scroll||offset>=scroll+viewport)continue
      const rect=positions.get(i)
      if(!rect)missing.push(i)
      else if(Math.abs(rect.top-top+scroll-offset)>0.25)misplaced.push(i)
    }
    return {height,anchor:anchor?.[0],fraction:anchor?(top-anchor[1].top)/height:null,missing,misplaced,count:rows.length}
  },nullable)
}

const transitions=[[[64,14,64]],[[64,14,64],[32,14,32]],[[32,32,56],[32,14,32]],[[48,32,56],[64,14,64]],[[16,14,29]],[[72,32,72],[36,14,36]]]
for(const nullable of [false,true]){
  for(const [top,bottom] of [[0,0],[4,4],[7.5,2.25]]){
    test('virtual typeahead preserves scroll anchor on reactive height changes (nullable='+nullable+', padding='+top+'/'+bottom+')',async({page})=>{
      await page.goto('/tests/browser/select-virtual-height.html?nullable='+nullable+'&top='+top+'&bottom='+bottom)
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const trigger=page.getByRole('combobox'),list=page.getByRole('listbox')
      await trigger.click()
      await expect(list.getByRole('option',{name:'Row 0',exact:true})).toBeAttached()
      try{
        for(const sequence of transitions){
          await page.evaluate(()=>window.heightAudit.change(32,14))
          await expect.poll(async()=> (await snapshot(list,nullable))?.height).toBe(32)
          await list.evaluate((element,position)=>{element.scrollTop=position},top+(100+(nullable?1:0))*32+8)
          await expect.poll(async()=> (await snapshot(list,nullable))?.anchor).toBe(100)
          const initial=await snapshot(list,nullable)
          for(const [size,font,expectedHeight] of sequence){
            await page.evaluate(([size,font])=>window.heightAudit.change(size,font),[size,font])
            await expect.poll(async()=>{
              const state=await snapshot(list,nullable)
              return !!state&&state.height===expectedHeight&&state.anchor===100
                &&Math.abs(state.fraction-initial.fraction)*expectedHeight<=1.5
                &&state.missing.length===0&&state.misplaced.length===0&&state.count<80
            }).toBe(true)
            expect(await page.evaluate(()=>window.heightAudit.selected())).toBe(nullable?null:0)
          }
        }
      }finally{await page.evaluate(()=>window.heightAudit.destroy())}
      await expect(trigger).toHaveCount(0)
    })
  }
}
