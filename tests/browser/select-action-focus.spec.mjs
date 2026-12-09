import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.actionFocusAudit.read())
for(const mode of ['document','open','closed']){
  for(const scenario of ['open','choose-update','choose-change','choose-close','escape','choose-reopen','escape-reopen']){
    for(const handoff of scenario.endsWith('reopen')?['none']:['none','inside','local','outer']){
      test('Vue select preserves '+handoff+' focus on '+scenario+' in '+mode,async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
        await page.goto('/tests/browser/select-action-focus.html')
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        await page.evaluate(args=>window.mountActionFocus(args),{mode,scenario,handoff})
        try{
          if(scenario==='open')await page.evaluate(()=>window.actionFocusAudit.arm())
          await page.keyboard.press('Enter')
          if(scenario!=='open'){
            await expect.poll(async()=>{const state=await read(page);return state.open&&state.focus==='search'}).toBe(true)
            if(scenario.startsWith('choose')){
              await page.keyboard.press('ArrowDown')
              await page.keyboard.press('ArrowDown')
              await expect.poll(async()=>(await read(page)).activeLabel).toBe('One')
            }
            await page.evaluate(()=>window.actionFocusAudit.arm())
            await page.keyboard.press(scenario.startsWith('escape')?'Escape':'Enter')
          }
          const chosen=scenario.startsWith('choose')
          const reopened=scenario.endsWith('reopen')
          const open=reopened||scenario==='open'&&['none','inside'].includes(handoff)
          const focus=handoff==='none'?(scenario==='open'||reopened?'search':'trigger'):handoff
          const expected={focus,open,opens:reopened?2:1,closes:open&&scenario==='open'?0:1,
            calls:handoff==='none'?0:1,updates:chosen?[1]:[],changes:chosen?[1]:[],value:chosen?1:0}
          await expect.poll(async()=>{const {activeLabel,...state}=await read(page);return state}).toEqual(expected)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          const {activeLabel,...settled}=await read(page)
          expect(settled).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.actionFocusAudit?.destroy())}
      })
    }
  }
}
