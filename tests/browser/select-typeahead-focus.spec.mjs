import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.typeaheadFocusAudit.read())
const cases=[
  {scenario:'open',virtual:false,selected:3,handoff:'none'},
  {scenario:'open',virtual:false,selected:3,handoff:'inside'},
  {scenario:'open',virtual:true,selected:9995,handoff:'none'},
  {scenario:'open',virtual:true,selected:9995,handoff:'inside'},
  {scenario:'open',virtual:true,selected:null,handoff:'none'},
  {scenario:'open',virtual:true,selected:null,handoff:'inside'},
  {scenario:'open',virtual:true,selected:3,handoff:'outer'},
  {scenario:'open',virtual:true,selected:3,handoff:'destroy'},
  {scenario:'end',virtual:true,selected:3,handoff:'inside',resize:true},
  ...['none','inside','local','outer','close-reopen','destroy'].map(handoff=>({scenario:'end',virtual:true,selected:3,handoff})),
]
for(const mode of ['document','open','closed']){
  for(const config of cases){
    test('typeahead '+config.scenario+' respects '+config.handoff+(config.resize?' after resize':'')+' (selected='+config.selected+', virtual='+config.virtual+', '+mode+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
      await page.goto('/tests/browser/select-typeahead-focus.html')
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      await page.evaluate(args=>window.mountTypeaheadFocus(args),{...config,mode})
      try{
        await page.evaluate(()=>window.typeaheadFocusAudit.open())
        if(config.scenario==='end'){
          await expect.poll(async()=>{const state=await read(page);return state.open&&state.focus==='Row 3'&&state.activeLabel==='Row 3'}).toBe(true)
          await page.evaluate(()=>window.typeaheadFocusAudit.arm())
          if(config.resize){
            await page.evaluate(()=>window.typeaheadFocusAudit.shrinkWindow())
            await expect.poll(()=>page.evaluate(()=>window.typeaheadFocusAudit.resizeState()))
              .toEqual({tailRemoved:true,sameFocus:true})
          }
          await page.keyboard.press('End')
        }
        const {scenario,handoff,selected}=config
        const destroyed=handoff==='destroy',reopened=handoff==='close-reopen'
        const focus=handoff==='none'?(scenario==='end'?'Row 9999':selected===null?'No selection':'Row '+selected):
          destroyed?'other':reopened?'inside':handoff
        const contract=async()=>{
          const state=await read(page)
          // Removing a focused virtual row may produce a null relatedTarget.
          // Preserve focus either way; if the popup closed, emit only once.
          const externalRemoval=scenario==='end'&&['local','outer'].includes(handoff)
          const open=externalRemoval?state.open:!destroyed&&handoff!=='outer'
          const closes=externalRemoval?Number(!open):Number(reopened||scenario==='open'&&handoff==='outer')
          return state.focus===focus&&state.open===open&&state.closes===closes
            &&state.opens===(reopened?2:1)&&state.calls===Number(handoff!=='none')
            &&state.mounted===!destroyed&&state.destroyed===destroyed&&state.value===selected
            &&state.updates.length===0&&state.changes.length===0
            &&(reopened?state.activeLabel==='Row 3'&&state.restoredScroll===true:state.oldDetached===(scenario==='end'?true:null))
            &&state.oldWindowIntact===(scenario==='end'&&handoff!=='none'?true:null)
            &&(handoff!=='none'||state.activeLabel===focus)
        }
        if(scenario==='end'&&destroyed){
          // Preserve the teardown contract and report individual differences
          // instead of hiding the failing field behind a boolean predicate.
          const expected={focus:'other',open:false,opens:1,closes:0,calls:1,
            updates:[],changes:[],value:selected,mounted:false,destroyed:true,
            oldDetached:true,activeLabel:null,oldWindowIntact:true,restoredScroll:false,errors:[]}
          const teardown=async()=>({...await read(page),errors:[...errors]})
          await expect.poll(teardown).toEqual(expected)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          expect(await teardown()).toEqual(expected)
        }else if(scenario==='end'&&reopened){
          // Report the exact public state when a blur handler closes and reopens
          // the popup. Row identity may be retained by the reopened window.
          const expected={focus:'inside',open:true,opens:2,closes:1,calls:1,
            updates:[],changes:[],value:selected,mounted:true,destroyed:false,
            activeLabel:'Row 3',oldWindowIntact:true,restoredScroll:true}
          const reopenedState=async()=>{
            const {oldDetached,...state}=await read(page)
            return state
          }
          await expect.poll(reopenedState).toEqual(expected)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          expect(await reopenedState()).toEqual(expected)
        }else{
          await expect.poll(contract).toBe(true)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          expect(await contract()).toBe(true)
        }
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.typeaheadFocusAudit?.destroy())}
    })
  }
}
