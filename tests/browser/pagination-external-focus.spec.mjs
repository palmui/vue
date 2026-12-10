import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.paginationExternalAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const mode of ['document','open','closed']){
  for(const scenario of ['page','total','disabled','hide-arrow','compact','retained','empty']){
    for(const handoff of ['none','local','outer','outside-before']){
      // A retained keyed control is not removed or disabled, so it need
      // not produce a blur reaction. Cover both retained-focus controls.
      if(scenario==='retained'&&['local','outer'].includes(handoff))continue
      test('Vue pagination external '+scenario+' preserves '+handoff+' focus in '+mode,async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        await page.goto('/tests/browser/pagination-external-focus.html?'+new URLSearchParams({mode,scenario,handoff}))
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        try{
          await page.evaluate(()=>window.paginationExternalAudit.prepare())
          const start=scenario==='total'?20:4
          expect(await read(page)).toEqual({focus:handoff==='outside-before'?'outer':'initial',
            value:start,changes:[],status:'Page '+start+' of 20',current:start,initialConnected:true,reactions:0})
          await page.evaluate(()=>window.paginationExternalAudit.transition())
          const current={page:12,total:12,disabled:4,'hide-arrow':4,compact:null,retained:5,empty:null}[scenario]
          const ordinary={page:'page',total:'page',disabled:'root','hide-arrow':'page',compact:'previous',retained:'initial',empty:'root'}[scenario]
          const focus=handoff==='none'?ordinary:handoff==='outside-before'?'outer':handoff
          const value={page:12,total:20,retained:5}[scenario]??4
          const status='Page '+(scenario==='empty'?0:scenario==='compact'?4:current)+' of '+(scenario==='empty'?0:scenario==='total'?12:20)
          const expected={focus,value,changes:[],status,current,
            initialConnected:['disabled','retained'].includes(scenario),reactions:Number(['local','outer'].includes(handoff))}
          await expect.poll(()=>read(page)).toEqual(expected)
          await frames(page)
          expect(await read(page)).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.paginationExternalAudit.destroy())}
      })
    }
  }
}
