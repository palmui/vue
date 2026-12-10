import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.uncontrolledAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
])for(const observe of [false,true]){
  test('uncontrolled '+variant+' retains its local model (multi='+multi+', observe='+observe+')',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/slider-uncontrolled.html?'+new URLSearchParams({variant,multi:String(multi),observe:String(observe)}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
    const value=n=>multi?[n,75]:n
    const state=(n,updates=[],commits=[])=>{
      const values=(multi?[n,75]:[n]).map(String)
      return {updates:observe?updates.map(value):[],commits:commits.map(value),inputs:values,submitted:values}
    }
    const verify=async expected=>{
      await expect.poll(()=>read(page)).toEqual(expected)
      await frames(page)
      expect(await read(page)).toEqual(expected)
    }
    const press=async()=>{
      await input.focus()
      await expect(input).toBeFocused()
      await page.keyboard.press('ArrowRight')
    }
    try{
      await verify(state(25))
      await press()
      await verify(state(30,[30],[30]))
      // A repeated input with the current value is not a new update.
      await input.evaluate(el=>{el.dispatchEvent(new Event('input',{bubbles:true}))})
      await verify(state(30,[30],[30]))
      await press()
      await verify(state(35,[30,35],[30,35]))
      await page.getByRole('button',{name:'Reset volume',exact:true}).click()
      await verify(state(25,[30,35,25],[30,35]))
      await press()
      await verify(state(30,[30,35,25,30],[30,35,30]))
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.uncontrolledAudit.destroy())}
  })
}
