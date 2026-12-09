import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.cascadeFocusAudit.read())
for(const mode of ['document','open','closed']){
  for(const scenario of ['leaf','parent','clear-selected','expand-only']){
    const handoffs=scenario==='expand-only'?['none']:['none','inside','local','outer','change-reopen','close-reopen','destroy']
    for(const handoff of handoffs){
      test('cascade select preserves '+handoff+' focus on '+scenario+' in '+mode,async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
        await page.goto('/tests/browser/select-cascade-focus.html')
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        await page.evaluate(args=>window.mountCascadeFocus(args),{mode,scenario,handoff})
        try{
          await page.evaluate(()=>window.cascadeFocusAudit.open())
          await expect.poll(async()=>{const state=await read(page);return state.open&&state.items.includes('Parent')}).toBe(true)
          const parent=scenario==='parent'||scenario==='expand-only'
          await page.evaluate(label=>window.cascadeFocusAudit.focusItem(label),parent?'Parent':'One')
          if(parent){
            await page.keyboard.press('Enter')
            await expect.poll(async()=>{const state=await read(page);return {focus:state.focus,open:state.open,items:state.items,updates:state.updates,changes:state.changes,closes:state.closes,parentAction:state.parentAction}}).toEqual({focus:'Leaf',open:true,items:['Leaf'],updates:[],changes:[],closes:0,parentAction:scenario==='parent'})
            if(scenario==='expand-only')return
            await page.evaluate(()=>window.cascadeFocusAudit.focusParent())
          }
          await page.evaluate(()=>window.cascadeFocusAudit.arm())
          await page.keyboard.press('Enter')
          const reopened=handoff.endsWith('reopen'),destroyed=handoff==='destroy'
          const value=scenario==='parent'?2:scenario==='clear-selected'?null:1
          const expected={focus:handoff==='none'?'trigger':destroyed?'other':reopened?'inside':handoff,
            open:reopened,opens:reopened?2:1,closes:destroyed?0:1,calls:handoff==='none'?0:1,
            updates:[value],changes:[value],value,mounted:!destroyed,destroyed}
          const contract=async()=>{const {items,parentAction,...state}=await read(page);return state}
          await expect.poll(contract).toEqual(expected)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          expect(await contract()).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.cascadeFocusAudit?.destroy())}
      })
    }
  }
}
