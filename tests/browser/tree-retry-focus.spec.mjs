import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.treeRetryAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const mode of ['document','open','closed'])
for(const virtual of [false,true])
for(const action of ['collapse','replace','ordinary'])
for(const handoff of ['none','local','outer']){
  test('Vue TreeView preserves '+handoff+' focus after retry '+action+' in '+mode+' virtual='+virtual,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/tree-retry-focus.html?'+new URLSearchParams({mode,virtual:String(virtual)}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    try{
      await expect.poll(()=>read(page)).toMatchObject({retry:false,requests:1,errors:[]})
      await page.evaluate(()=>window.treeRetryAudit.reject())
      const failure=[['branch','offline']]
      await expect.poll(()=>read(page)).toMatchObject({retry:true,requests:1,errors:failure})
      await page.evaluate(handoff=>window.treeRetryAudit.prepare(handoff),handoff)
      expect(await read(page)).toEqual({
        focus:'retry',rows:[['Branch','true','0'],['Other',null,'-1']],
        retry:true,requests:1,errors:failure,reactions:0
      })
      await page.evaluate(action=>window.treeRetryAudit.change(action),action)
      const ordinary=action==='ordinary'
      const expected={
        focus:ordinary?'retry':handoff==='none'?'Branch':handoff,
        rows:[['Branch',ordinary?'true':action==='collapse'?'false':null,'0'],['Other',null,'-1']],
        retry:ordinary,requests:1,errors:failure,reactions:Number(!ordinary&&handoff!=='none')
      }
      await expect.poll(()=>read(page)).toEqual(expected)
      await frames(page)
      expect(await read(page)).toEqual(expected)
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.treeRetryAudit.destroy())}
  })
}
