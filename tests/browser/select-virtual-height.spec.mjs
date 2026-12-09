import {test,expect} from './coverage-fixture.mjs'

async function snapshot(list,nullable,expectedHeight){
  return list.evaluate((element,{nullable,expectedHeight})=>{
    const rows=[...element.querySelectorAll('[role=option]')]
    const padding=Number.parseFloat(element.ownerDocument.defaultView.getComputedStyle(element).paddingTop)||0
    const top=element.getBoundingClientRect().top+element.clientTop
    const scroll=element.scrollTop,viewport=element.clientHeight
    const positions=new Map(),ids=new Set(),identityErrors=[],misplaced=[]
    const size=10000+(nullable?1:0)
    let emptyCount=0
    // The fixture supplies known row labels and sizes; do not infer the
    // expected height or identity from whichever row the virtualizer renders.
    for(const row of rows){
      const label=row.textContent.trim(),match=/^Row (\d+)$/.exec(label)
      if(!row.id||ids.has(row.id))identityErrors.push('Missing or duplicate ID: '+label)
      ids.add(row.id)
      if(row.getAttribute('aria-setsize')!==String(size))identityErrors.push('Wrong set size: '+label)
      const rect=row.getBoundingClientRect()
      if(label==='No selection'){
        emptyCount++
        if(!nullable||emptyCount>1||row.getAttribute('aria-posinset')!=='1')identityErrors.push('Unexpected empty option')
        if(Math.abs(rect.height-expectedHeight)>0.25||Math.abs(rect.top-top+scroll-padding)>0.25)misplaced.push('No selection')
        continue
      }
      const index=match?Number(match[1]):-1
      if(index<0||index>=10000||label!=='Row '+index||positions.has(index)){
        identityErrors.push('Unexpected or duplicate row: '+label)
        continue
      }
      if(row.getAttribute('aria-posinset')!==String(index+1+(nullable?1:0)))identityErrors.push('Wrong position: '+label)
      positions.set(index,rect)
      const offset=padding+(index+(nullable?1:0))*expectedHeight
      if(Math.abs(rect.height-expectedHeight)>0.25||Math.abs(rect.top-top+scroll-offset)>0.25)misplaced.push(index)
    }
    const anchor=[...positions].find(([,rect])=>rect.top<=top&&rect.bottom>top)
    const missing=[]
    let expectedVisible=0
    for(let i=0;i<10000;i++){
      const offset=padding+(i+(nullable?1:0))*expectedHeight
      if(offset+expectedHeight<=scroll||offset>=scroll+viewport)continue
      expectedVisible++
      if(!positions.has(i))missing.push(i)
    }
    const emptyVisible=nullable&&padding+expectedHeight>scroll&&padding<scroll+viewport
    if(emptyVisible&&emptyCount!==1)identityErrors.push('Missing visible empty option')
    return {anchor:anchor?.[0],fraction:anchor?(top-anchor[1].top)/expectedHeight:null,missing,misplaced,identityErrors,
      bounded:rows.length>0&&rows.length<80&&expectedVisible>0,scroll,count:rows.length}
  },{nullable,expectedHeight})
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
          const complete={missing:[],misplaced:[],identityErrors:[],bounded:true}
          await expect.poll(()=>snapshot(list,nullable,32)).toMatchObject(complete)
          const requested=top+(100+(nullable?1:0))*32+8
          await list.evaluate((element,position)=>{element.scrollTop=position},requested)
          await expect.poll(async()=>{
            const state=await snapshot(list,nullable,32)
            return {...state,scrollAtRequest:Math.abs(state.scroll-requested)<=1,
              quarterRow:state.fraction!==null&&Math.abs(state.fraction-0.25)*32<=1}
          }).toMatchObject({...complete,anchor:100,scrollAtRequest:true,quarterRow:true})
          const initial=await snapshot(list,nullable,32)
          for(const [size,font,expectedHeight] of sequence){
            await page.evaluate(([size,font])=>window.heightAudit.change(size,font),[size,font])
            await expect.poll(async()=>{
              const state=await snapshot(list,nullable,expectedHeight)
              return {...state,fractionPreserved:state.fraction!==null&&Math.abs(state.fraction-initial.fraction)*expectedHeight<=1.5}
            }).toMatchObject({...complete,anchor:100,fractionPreserved:true})
            expect(await page.evaluate(()=>window.heightAudit.selected())).toBe(nullable?null:0)
          }
        }
      }finally{await page.evaluate(()=>window.heightAudit.destroy())}
      await expect(trigger).toHaveCount(0)
    })
  }
}
