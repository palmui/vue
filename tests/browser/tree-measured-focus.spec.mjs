import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.treeRevealAudit.read())
const frames=(page,count=12)=>page.evaluate(async count=>{
  for(let i=0;i<count;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
},count)

for(const mode of ['document','open','closed'])
for(const targetHeight of [56,120,240,320])
for(const position of [299,280]){
  test('measured Vue tree retains keyboard reveal in '+mode+' height='+targetHeight+' from row '+position,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/tree-measured-focus.html?'+new URLSearchParams({mode,targetHeight:String(targetHeight),position:String(position)}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const revealed=state=>state.focus==='300'&&state.height===240&&state.count<40
      &&state.top!==null&&state.bottom!==null
      &&Math.abs(Math.min(state.bottom,state.height)-Math.max(state.top,0)-Math.min(targetHeight,240))<.51
    try{
      await expect.poll(()=>read(page)).toMatchObject({height:240,first:1,delta:0,firstHeight:56})
      await page.evaluate(()=>window.treeRevealAudit.prepare())
      expect((await read(page)).focus).toBe('1')
      await page.keyboard.press('End')
      // Require final measured geometry, not only the initial estimate or
      // a focused DOM node that is pinned outside the viewport.
      await frames(page)
      await expect.poll(async()=>revealed(await read(page))).toBe(true)
      await frames(page,4)
      expect(revealed(await read(page))).toBe(true)

      await page.evaluate(()=>window.treeRevealAudit.resize(undefined))
      await expect.poll(()=>read(page)).toMatchObject({count:300,focus:'300'})
      await page.evaluate(()=>window.treeRevealAudit.resize(240))
      await frames(page)
      await expect.poll(async()=>revealed(await read(page))).toBe(true)
      await frames(page,4)
      expect(revealed(await read(page))).toBe(true)

      // An intentionally offscreen focused row must not cause subsequent
      // measurements to override the user's scroll position.
      await page.evaluate(()=>window.treeRevealAudit.scroll(5600))
      await expect.poll(()=>read(page)).toMatchObject({focus:'300',scroll:5600,first:101,delta:0,firstHeight:56})
      const manual=await read(page)
      expect(manual.top).toBeGreaterThan(240)
      await page.evaluate(()=>window.treeRevealAudit.changeHeight(80))
      await frames(page)
      await expect.poll(()=>read(page)).toMatchObject({focus:'300',first:101,firstHeight:80})
      const measured=await read(page)
      expect(measured.top).toBeGreaterThan(240)
      expect(Math.abs(measured.delta-manual.delta)).toBeLessThan(1.1)

      await page.evaluate(()=>window.treeRevealAudit.transferFocus())
      await page.evaluate(()=>window.treeRevealAudit.changeHeight(96))
      await frames(page)
      await expect.poll(()=>read(page)).toMatchObject({focus:'outside',first:101,firstHeight:96})
      const external=await read(page)
      expect(Math.abs(external.delta-measured.delta)).toBeLessThan(1.1)
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.treeRevealAudit.destroy())}
  })
}
