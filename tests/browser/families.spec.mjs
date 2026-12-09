import {test,expect} from './coverage-fixture.mjs'
test.beforeEach(async({page})=>{await page.goto('/tests/browser/families.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true')})
test('Vue choice chips animate selection and remain keyboard-operable with reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'})
 const group=page.getByRole('radiogroup',{name:'Choices'})
 const alpha=group.getByRole('radio',{name:'Alpha'}),beta=group.getByRole('radio',{name:'Beta'})
 await expect(alpha).toHaveAttribute('aria-checked','true')
 await expect(beta).toHaveAttribute('aria-checked','false')
 await expect(alpha).toHaveAttribute('tabindex','0')
 await expect(beta).toHaveAttribute('tabindex','-1')
 await beta.click()
 await expect(beta).toHaveAttribute('aria-checked','true')
 await expect(alpha).toHaveAttribute('aria-checked','false')
 await expect(beta).toBeFocused()
 const visualScale=()=>beta.evaluate(el=>Number.parseFloat(getComputedStyle(el).scale)||1)
 // A named animation is not evidence that the visual selection changes.
 await expect.poll(visualScale).toBeGreaterThan(1.02)
 await page.emulateMedia({reducedMotion:'reduce'})
 await expect.poll(visualScale).toBe(1)
 await expect.poll(()=>beta.evaluate(el=>el.getAnimations().filter(a=>a.playState==='running'||a.pending).length)).toBe(0)
 await page.keyboard.press('ArrowLeft')
 await expect(alpha).toBeFocused()
 await expect(alpha).toHaveAttribute('aria-checked','true')
 await expect(alpha).toHaveAttribute('tabindex','0')
 await expect(beta).toHaveAttribute('aria-checked','false')
 await expect(beta).toHaveAttribute('tabindex','-1')
 expect(await alpha.evaluate(el=>Number.parseFloat(getComputedStyle(el).scale)||1)).toBe(1)
})

test('Vue category picker reveals the actual selected category at both scroll boundaries',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'})
 const group=page.getByRole('radiogroup',{name:'Categories'})
 const first=group.getByRole('radio',{name:'Category 0',exact:true})
 const last=group.getByRole('radio',{name:'Category 19',exact:true})
 const viewport=page.locator('.palm-ui-category-picker__viewport')
 const position=option=>option.evaluate(el=>{
  const viewport=el.closest('.palm-ui-category-picker__viewport'),r=el.getBoundingClientRect(),v=viewport.getBoundingClientRect()
  const left=v.left+viewport.clientLeft,right=left+viewport.clientWidth
  return {fullyVisible:r.left>=left-1&&r.right<=right+1,scroll:viewport.scrollLeft,maxScroll:viewport.scrollWidth-viewport.clientWidth}
 })
 await expect(first).toHaveAttribute('aria-checked','true')
 await expect.poll(()=>position(first)).toMatchObject({fullyVisible:true,scroll:0})
 expect((await position(last)).fullyVisible).toBe(false)
 await page.evaluate(()=>api.setCategory('19'))
 await expect(last).toHaveAttribute('aria-checked','true')
 await expect(first).toHaveAttribute('aria-checked','false')
 await expect(last).toHaveAttribute('tabindex','0')
 await expect.poll(async()=>{
  const state=await position(last)
  return state.fullyVisible&&state.maxScroll>0&&Math.abs(state.scroll-state.maxScroll)<=1
 }).toBe(true)
 await page.evaluate(()=>api.setCategory('0'))
 await expect(first).toHaveAttribute('aria-checked','true')
 await expect(last).toHaveAttribute('aria-checked','false')
 await expect.poll(()=>position(first)).toMatchObject({fullyVisible:true,scroll:0})
})
test('Vue accordion restores focus and excludes collapsed fields from keyboard navigation',async({page})=>{
 const general=page.getByRole('button',{name:'General'}),security=page.getByRole('button',{name:'Security'})
 const input=page.getByRole('textbox',{name:'General input'})
 const securityInput=page.getByRole('textbox',{name:'Security input'})
 const state=trigger=>trigger.evaluate(button=>{
  const id=button.getAttribute('aria-controls'),panel=id&&button.getRootNode().getElementById(id)
  return panel?{expanded:button.getAttribute('aria-expanded'),inert:panel.inert,hidden:panel.getAttribute('aria-hidden')==='true',
    field:panel.querySelector('input')?.getAttribute('aria-label')}:null
 })
 await expect.poll(()=>state(general)).toEqual({expanded:'true',inert:false,hidden:false,field:'General input'})
 await expect.poll(()=>state(security)).toEqual({expanded:'false',inert:true,hidden:true,field:'Security input'})
 await input.focus()
 await expect(input).toBeFocused()
 await page.evaluate(()=>api.setOpen(['b']))
 await expect(general).toBeFocused()
 await expect.poll(()=>state(general)).toEqual({expanded:'false',inert:true,hidden:true,field:'General input'})
 await expect.poll(()=>state(security)).toEqual({expanded:'true',inert:false,hidden:false,field:'Security input'})
 await expect(input).toHaveCount(0)
 // A collapsed field must be skipped by the browser itself, not just
 // reported as collapsed by its trigger.
 await page.keyboard.press('Tab')
 await expect(security).toBeFocused()
 await page.keyboard.press('Tab')
 await expect(securityInput).toBeFocused()
 await general.click()
 await expect.poll(()=>state(general)).toEqual({expanded:'true',inert:false,hidden:false,field:'General input'})
 await expect.poll(()=>state(security)).toEqual({expanded:'false',inert:true,hidden:true,field:'Security input'})
 await expect(securityInput).toHaveCount(0)
 await page.keyboard.press('Tab')
 await expect(input).toBeFocused()
})
test('Vue elastic slider synchronizes keyboard and pointer values, respects fieldset locking and recovers',async({page})=>{
 const input=page.getByRole('slider',{name:'Volume'}),root=page.locator('.palm-ui-slider')
 const read=()=>page.evaluate(()=>({model:api.slider(),commits:[...api.commits]}))
 const verify=async(value,commits)=>{
  await expect(input).toHaveValue(String(value))
  await expect(root.locator('.palm-ui-slider__value')).toHaveText(String(value))
  await expect.poll(read).toEqual({model:value,commits})
  await expect.poll(async()=>root.evaluate(el=>{
   const surface=el.querySelector('.palm-ui-slider__surface').getBoundingClientRect()
   const fill=el.querySelector('.palm-ui-slider__fill').getBoundingClientRect()
   return surface.width>0?Math.abs(fill.width/surface.width*100):null
  })).toBeCloseTo(value,0)
 }
 const clickAtEighty=async()=>{
  const box=await root.boundingBox()
  expect(box?.width).toBeGreaterThan(0)
  expect(box?.height).toBeGreaterThan(0)
  const point={x:box.x+box.width*.8,y:box.y+box.height/2}
  expect(await root.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),point)).toBe(true)
  await page.mouse.click(point.x,point.y)
 }
 await verify(25,[])
 await input.focus()
 await expect(input).toBeFocused()
 await page.keyboard.press('ArrowRight')
 await verify(30,[30])
 await page.evaluate(()=>api.setLocked(true))
 await expect(input).toBeDisabled()
 await clickAtEighty()
 await verify(30,[30])
 // The same real input must change the value once the lock is removed.
 // This rules out a false pass caused by a missed click or inert fixture.
 await page.evaluate(()=>api.setLocked(false))
 await expect(input).toBeEnabled()
 await clickAtEighty()
 await expect(input).toBeFocused()
 await verify(80,[30,80])
 await page.keyboard.press('End')
 await verify(100,[30,80,100])
 await page.keyboard.press('End')
 await verify(100,[30,80,100])
 await page.keyboard.press('Home')
 await verify(0,[30,80,100,0])
})
