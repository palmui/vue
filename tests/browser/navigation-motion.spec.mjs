import {test,expect} from './coverage-fixture.mjs'
test.beforeEach(async({page})=>{await page.goto('/tests/browser/navigation-motion.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true')})
test('Vue tabs animate selected content and settle when reduced motion changes',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'})
 const general=page.getByRole('tab',{name:'General'}),history=page.getByRole('tab',{name:'History'})
 const panel=page.getByRole('tabpanel'),content=panel.locator('.palm-ui-tabs__content')
 const motion=()=>content.evaluate(el=>{
  const style=getComputedStyle(el),matrix=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform)
  return {opacity:Number(style.opacity),offset:matrix.m41,active:el.getAnimations().some(animation=>animation.playState==='running'||animation.pending)}
 })
 const settled={opacity:1,offset:0,active:false}
 await expect(general).toHaveAttribute('aria-selected','true')
 await expect(panel).toHaveAccessibleName('General')
 await expect.poll(motion).toEqual(settled)
 await page.getByRole('textbox',{name:'Field a'}).focus()
 await page.evaluate(()=>api.setTab('b'))
 await expect(history).toBeFocused()
 await expect(history).toHaveAttribute('aria-selected','true')
 await expect(general).toHaveAttribute('aria-selected','false')
 await expect(panel).toHaveAccessibleName('History')
 await expect(panel.getByRole('textbox',{name:'Field b'})).toBeVisible()
 await expect(panel.getByRole('textbox',{name:'Field a'})).toHaveCount(0)
 // A named animation alone cannot prove that the rendered content moves or fades.
 await expect.poll(async()=>{
  const state=await motion()
  return state.active&&state.opacity<0.99&&state.opacity>=0&&state.offset>0
 }).toBe(true)
 await page.emulateMedia({reducedMotion:'reduce'})
 await expect.poll(motion).toEqual(settled)
 await expect(panel).not.toHaveAttribute('data-animating')
 await expect(history).toBeFocused()
 await general.click()
 await expect(panel).toHaveAccessibleName('General')
 await expect(panel.getByRole('textbox',{name:'Field a'})).toBeVisible()
 await expect(general).toHaveAttribute('aria-selected','true')
 await expect.poll(motion).toEqual(settled)
})
test('Vue pagination rolls the displayed digits without replacing the live region',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'})
 const nav=page.locator('.palm-ui-pagination'),status=nav.getByRole('status'),digits=nav.locator('.palm-ui-pagination__digits')
 const sample=()=>digits.evaluate(root=>{
  const rows=[...root.querySelectorAll('[data-pagination-digit]')];
  return {current:rows.map(row=>row.textContent).join(''),text:root.textContent,
   running:root.getAnimations({subtree:true}).some(a=>a.playState==='running'||a.pending),
   offset:Math.max(0,...rows.map(row=>Math.abs(row.getBoundingClientRect().top-row.parentElement.getBoundingClientRect().top)))};
 })
 await expect(status).toHaveText('Page 4 of 12')
 await expect.poll(sample).toMatchObject({current:'4',text:'4',running:false})
 const original=await status.elementHandle()
 try{
  await nav.getByRole('button',{name:'Next',exact:true}).click()
  await expect(status).toHaveText('Page 5 of 12')
  await expect(nav.getByRole('button',{name:'Page 5',exact:true})).toHaveAttribute('aria-current','page')
  expect(await status.evaluate((node,initial)=>node===initial,original)).toBe(true)
  await expect.poll(async()=>{
   const state=await sample()
   return state.current==='5'&&state.running&&state.offset>0.5
  }).toBe(true)
  await page.evaluate(()=>{api.setPage(12);api.setAnimated(false)})
  await expect(status).toHaveText('Page 12 of 12')
  await expect(nav.getByRole('button',{name:'Next',exact:true})).toBeDisabled()
  await expect(nav.getByRole('button',{name:'Page 12',exact:true})).toHaveAttribute('aria-current','page')
  await expect(nav.locator('[data-pagination-digit]')).toHaveCount(2)
  await expect.poll(sample).toMatchObject({current:'12',text:'12',running:false})
  await expect.poll(async()=>(await sample()).offset).toBeLessThan(0.5)
  await page.evaluate(()=>api.setPage(9))
  await expect(status).toHaveText('Page 9 of 12')
  await expect(nav.locator('[data-pagination-digit]')).toHaveCount(1)
  await expect.poll(sample).toMatchObject({current:'9',text:'9',running:false})
  expect(await status.evaluate((node,initial)=>node===initial,original)).toBe(true)
 }finally{await original.dispose()}
})

test('Vue tabs reveal the selected control after viewport resize and model changes in LTR and RTL',async({page})=>{
  const first=page.getByRole('tab',{name:'General'}),last=page.getByRole('tab',{name:'History'})
  const viewport=page.locator('.palm-ui-tabs-scroll')
  const visible=async(tab)=>tab.evaluate(el=>{
    const host=el.closest('.palm-ui-tabs-scroll'),a=host.getBoundingClientRect(),r=el.getBoundingClientRect()
    const scale=a.width/host.offsetWidth,left=a.left+host.clientLeft*scale
    return r.left>=left-1.1&&r.right<=left+host.clientWidth*scale+1.1
  })
  await page.evaluate(()=>api.setAnimated(false))
  for(const direction of ['ltr','rtl']){
    await page.evaluate(dir=>{
      const root=document.querySelector('.tabs-root')
      root.dir=dir;root.style.width='600px'
      api.setTab('b')
    },direction)
    await expect(last).toHaveAttribute('aria-selected','true')
    await page.evaluate(()=>{
      const root=document.querySelector('.tabs-root'),buttons=[...root.querySelectorAll('[role="tab"]')]
      root.style.width=(Math.max(...buttons.map(el=>el.offsetWidth))+8)+'px'
    })
    await expect.poll(()=>visible(last)).toBe(true)
    await expect.poll(()=>viewport.evaluate(el=>Math.abs(el.scrollLeft))).toBeGreaterThan(1)
    await page.evaluate(()=>api.setTab('a'))
    await expect(first).toHaveAttribute('aria-selected','true')
    await expect.poll(()=>visible(first)).toBe(true)
    await expect.poll(()=>viewport.evaluate(el=>Math.abs(el.scrollLeft))).toBeLessThanOrEqual(1)
  }
})

test('Vue shared navigation indicator retains hidden geometry and slides on re-entry',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  const root=page.getByRole('navigation',{name:'Motion menu'}),marker=root.locator('.palm-ui-nav-menu__indicator'),first=root.locator('[data-nav-trigger="first"]'),second=root.locator('[data-nav-trigger="second"]'),outside=page.locator('#outside-navigation')
  const geometry=()=>marker.evaluate(el=>{
    const rect=el.getBoundingClientRect()
    return {x:rect.x,y:rect.y,width:rect.width,height:rect.height}
  })
  const distance=(a,b)=>a&&b?Math.max(...['x','y','width','height'].map(key=>Math.abs(a[key]-b[key]))):Infinity
  const aligned=async(target)=>distance(await geometry(),await target.boundingBox())
  const settled=async(target)=>{
    await expect.poll(()=>aligned(target)).toBeLessThan(1)
    await expect.poll(()=>marker.evaluate(el=>el.getAnimations().length)).toBe(0)
  }
  await expect(marker).toBeHidden()
  await first.hover()
  await expect(marker).toHaveCSS('opacity','1')
  await settled(first)
  const previous=await geometry()
  const original=await marker.elementHandle()
  try{
    await outside.hover()
    await expect(marker).toHaveCSS('opacity','0')
    await expect(marker).toBeVisible()
    expect(distance(await geometry(),previous)).toBeLessThan(1)
    expect(await root.locator('[data-active], [aria-current="page"]').count()).toBe(0)
    const destination=await second.boundingBox()
    expect(destination).not.toBeNull()
    expect(destination.x-previous.x).toBeGreaterThan(10)
    // Observe actual intermediate geometry, rather than a transition name
    // or a CSS variable that may not affect the rendered indicator.
    await second.hover()
    await expect.poll(async()=>{
      const current=await geometry()
      return current.x>previous.x+1&&current.x<destination.x-1
        &&current.width>Math.min(previous.width,destination.width)-1
        &&current.width<Math.max(previous.width,destination.width)+1
        &&await marker.evaluate(el=>el.getAnimations().some(animation=>animation.playState==='running'))
    }).toBe(true)
    await settled(second)
    await expect(marker).toHaveCSS('opacity','1')
    expect(await marker.evaluate((node,initial)=>node===initial,original)).toBe(true)
  }finally{await original.dispose()}
  await page.evaluate(()=>api.setMenuValue('first'))
  await outside.hover()
  await expect(marker).toHaveCSS('opacity','1')
  await expect(first).toHaveAttribute('aria-current','page')
  await settled(first)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>api.setMenuValue(null))
  await expect(marker).toHaveCSS('opacity','0')
  expect(await marker.evaluate(el=>el.getAnimations().length)).toBe(0)
  await page.evaluate(()=>api.removeMenuItem('first'))
  await expect(marker).toBeHidden()
  await second.hover()
  await expect(marker).toHaveCSS('opacity','1')
  await settled(second)
  await outside.hover()
  await expect(marker).toHaveCSS('opacity','0')
  await page.evaluate(()=>api.setMenuBreakpoint(10000))
  await expect(marker).toBeHidden()
  await page.evaluate(()=>api.setMenuBreakpoint(0))
  await expect(root.locator('[data-nav-trigger="second"]')).toBeVisible()
  await expect(marker).toBeHidden()
})
