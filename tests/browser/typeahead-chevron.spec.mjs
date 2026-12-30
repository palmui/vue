import {test, expect} from './coverage-fixture.mjs'

async function contrastPixels(page,glyph){
  // Compare the painted glyph with the same trigger background under it.
  const clip=await glyph.boundingBox()
  expect(clip?.width).toBe(16)
  expect(clip?.height).toBe(16)
  const painted=await page.screenshot({clip,animations:'disabled'})
  await glyph.evaluate(element=>element.style.setProperty('visibility','hidden'))
  let baseline
  try{baseline=await page.screenshot({clip,animations:'disabled'})}
  finally{await glyph.evaluate(element=>element.style.removeProperty('visibility'))}
  return page.evaluate(async({painted,baseline})=>{
    async function read(png){
      const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+png)).blob())
      const canvas=document.createElement('canvas')
      canvas.width=image.width;canvas.height=image.height
      const context=canvas.getContext('2d')
      context.drawImage(image,0,0)
      return context.getImageData(0,0,image.width,image.height).data
    }
    function luminance(pixels,offset){
      return [0.2126,0.7152,0.0722].reduce((sum,weight,channel)=>{
        const value=pixels[offset+channel]/255
        return sum+weight*(value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4)
      },0)
    }
    const [before,after]=await Promise.all([read(painted),read(baseline)])
    let changed=0, contrasting=0, strongest=1
    for(let i=0;i<before.length;i+=4){
      if(![0,1,2].some(channel=>before[i+channel]!==after[i+channel]))continue
      changed++
      const a=luminance(before,i),b=luminance(after,i)
      const ratio=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)
      strongest=Math.max(strongest,ratio)
      if(ratio>=3)contrasting++
    }
    return {changed,contrasting,strongest}
  },{painted:painted.toString('base64'),baseline:baseline.toString('base64')})
}

const themes=['carbon','ember','graphite','midnight','paper','porcelain','slate','smoke']
const scenarios=[
  ...themes.map(theme=>({kind:'standalone',theme,forcedColors:'active'})),
  ...['midnight','paper'].flatMap(theme=>[
    {kind:'standalone',theme,forcedColors:'none'},
    {kind:'native',theme,forcedColors:'active'},
  ]),
  {kind:'phone-code',layout:'split',theme:'midnight',forcedColors:'active'},
  {kind:'phone-flag',layout:'combined',theme:'midnight',forcedColors:'active'},
  {kind:'email',theme:'midnight',forcedColors:'active'},
]
for(const {kind,layout,theme,forcedColors} of scenarios){
  test(`Typeahead paints a contrasting chevron for ${kind}/${theme}/${forcedColors}`,async({page})=>{
    await page.emulateMedia({forcedColors,colorScheme:'light',reducedMotion:'reduce'})
    const query=new URLSearchParams({kind,theme})
    if(layout)query.set('layout',layout)
    await page.goto('/tests/browser/typeahead-chevron.html?'+query)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    expect(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches)).toBe(forcedColors==='active')
    const glyph=page.locator('svg.palm-ui-selectbox-typeahead-chevron,.palm-ui-selectbox-typeahead-chevron > svg')
    await expect(glyph).toBeVisible()
    const contrast=await contrastPixels(page,glyph)
    expect(contrast.changed,JSON.stringify(contrast)).toBeGreaterThanOrEqual(8)
    expect(contrast.contrasting,JSON.stringify(contrast)).toBeGreaterThanOrEqual(4)

    const trigger=page.getByRole('combobox',{name:kind==='email'?'Email domain':kind.startsWith('phone')?/^Country:/: 'Choice'})
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toBeVisible()
    if(kind==='standalone'||kind==='native'){
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      expect(await page.evaluate(()=>chevronAudit.state())).toEqual({model:'gamma',updates:['gamma'],changes:['gamma']})
      await expect(trigger).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button',{name:'After'})).toBeFocused()
    }else{
      const state=await page.evaluate(()=>chevronAudit.state())
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      expect(await page.evaluate(()=>chevronAudit.state())).toEqual(state)
    }
  })
}
