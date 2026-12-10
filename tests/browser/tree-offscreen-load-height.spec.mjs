import {test,expect} from './coverage-fixture.mjs'
const read=page=>page.evaluate(()=>window.treeHeightAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const mode of ['document','open','closed'])
for(const action of ['resolve','collapse','error','unchanged'])
for(const concurrent of [false,true]){
  test('Vue virtual tree preserves its anchor after '+(concurrent?'concurrent scroll and ':'offscreen ')+action+' in '+mode,async({page})=>{
    const pageErrors=[]
    page.on('pageerror',error=>pageErrors.push(error.message))
    await page.goto('/tests/browser/tree-offscreen-load-height.html?mode='+mode)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    try{
      // Fixed CSS geometry: 300 rows at 56px, plus the 56px loading
      // message or 112px retry message. No use of production offset helpers.
      await expect.poll(()=>read(page)).toMatchObject({total:16856,scroll:0,branchMounted:true,requests:1,errors:[]})
      if(!concurrent){
        await page.evaluate(()=>window.treeHeightAudit.scroll(5000))
        await expect.poll(()=>read(page)).toMatchObject({
          total:16856,scroll:5000,first:'r86',delta:-16,branchMounted:false,requests:1,errors:[]
        })
      }
      await page.evaluate(({action,concurrent})=>window.treeHeightAudit.change(action,concurrent),{action,concurrent})
      const unchanged=action==='unchanged',errors=action==='error'?[['branch','offline']]:[]
      const expected={total:unchanged?16856:16800,scroll:unchanged?5000:4944,
        first:'r86',delta:-16,branchMounted:false,requests:1,errors}
      await expect.poll(()=>read(page)).toMatchObject(expected)
      await frames(page)
      const after=await read(page)
      expect(after).toMatchObject(expected)
      expect(after.visible.length).toBeGreaterThan(0)
      expect(after.visible[0].top).toBeLessThanOrEqual(0)
      expect(after.visible.at(-1).bottom).toBeGreaterThanOrEqual(240)
      for(const [index,row] of after.visible.entries()){
        expect(row.height).toBe(56)
        if(index){
          expect(Number(row.key.slice(1))).toBe(Number(after.visible[index-1].key.slice(1))+1)
          expect(Math.abs(row.top-after.visible[index-1].bottom)).toBeLessThan(.02)
        }
      }
      await page.evaluate(()=>window.treeHeightAudit.scroll(0))
      const returned={total:action==='error'?16912:unchanged?16856:16800,scroll:0,
        branchMounted:true,retry:action==='error',requests:1,errors}
      await expect.poll(()=>read(page)).toMatchObject(returned)
      await frames(page)
      expect(await read(page)).toMatchObject(returned)
      expect(pageErrors).toEqual([])
    }finally{await page.evaluate(()=>window.treeHeightAudit.destroy())}
  })
}
