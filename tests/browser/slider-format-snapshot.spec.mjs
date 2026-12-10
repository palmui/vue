import {test,expect} from './coverage-fixture.mjs'
const read=page=>page.evaluate(()=>window.snapshotAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const multi of [false,true])for(const mode of ['mutate','retain','control']){
  test('Vue track formatter cannot modify its model snapshot ('+mode+', multi='+multi+')',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
    await page.goto('/tests/browser/slider-format-snapshot.html?'+new URLSearchParams({multi:String(multi),mode}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const value=n=>multi?[n,75]:n
    const state=(n,updates=[],commits=[])=>{
      const values=multi?[n,75]:[n],strings=values.map(String),labels=values.map(v=>v+' units')
      return {model:value(n),updates,commits,inputs:strings,aria:labels,bubbles:labels,
        summary:values.join(' / '),submitted:strings}
    }
    try{
      expect(await read(page)).toEqual(state(25))
      if(mode==='retain'){
        await page.evaluate(()=>window.snapshotAudit.mutateRetained())
        // A prop patch without a range change exposes a mutated computed cache.
        await expect(page.locator('.palm-ui-slider-track__header')).toContainText('New volume')
        await frames(page)
        expect(await read(page)).toEqual(state(25))
      }
      const input=page.getByRole('slider',{name:multi?'Lower volume':mode==='retain'?'New volume':'Audit volume',exact:true})
      await input.focus()
      await expect(input).toBeFocused()
      await page.keyboard.press('ArrowRight')
      const expected=state(30,[value(30)],[value(30)])
      await expect.poll(()=>read(page)).toEqual(expected)
      await frames(page)
      expect(await read(page)).toEqual(expected)
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.snapshotAudit.destroy())}
  })
}
