import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.dragAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const strings=value=>(Array.isArray(value)?value:[value]).map(String)

for(const {variant,multi} of [
  {variant:'elastic',multi:false},{variant:'track',multi:false},{variant:'track',multi:true},
]){
  for(const policy of ['replace','reject','external','accept']){
    test('controlled '+variant+' pointer gesture respects '+policy+' (multi='+multi+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/slider-drag-ownership.html?'+new URLSearchParams({variant,multi:String(multi),policy}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const input=page.getByRole('slider',{name:multi?'Lower volume':'Audit volume',exact:true})
      const rail=page.locator(variant==='elastic'?'.palm-ui-slider':'.palm-ui-slider-track__rail')
      const initial=multi?[25,75]:25
      const proposed=multi?[35,75]:35
      const final=multi?[45,75]:45
      const authoritative=policy==='reject'?initial:multi?[10,75]:80
      const state=(model,updates,commits,active=false)=>({model,updates,commits,active,inputs:strings(model),submitted:strings(model)})
      const verify=async expected=>{await expect.poll(()=>read(page)).toEqual(expected);await frames(page);expect(await read(page)).toEqual(expected)}
      const start=async value=>{
        const box=await rail.boundingBox()
        expect(box?.width).toBeGreaterThan(60)
        const thumb=variant==='track'?await page.locator('.palm-ui-slider-track__thumb').first().boundingBox():null
        const x=thumb?thumb.x+thumb.width/2:box.x+box.width*(Array.isArray(value)?value[0]:value)/100
        const y=thumb?thumb.y+thumb.height/2:box.y+box.height/2
        await page.mouse.move(x,y)
        await page.mouse.down()
        await expect(input).toBeFocused()
        await expect.poll(async()=> (await read(page)).active).toBe(true)
        return ratio=>page.mouse.move(x+box.width*ratio,y)
      }
      try{
        expect(await read(page)).toEqual(state(initial,[],[]))
        const move=await start(initial)
        if(policy==='external'){
          await page.evaluate(()=>window.dragAudit.replace())
          await verify(state(authoritative,[],[]))
        }else{
          await move(.1)
          await verify(policy==='accept'?state(proposed,[proposed],[],true):state(authoritative,[proposed],[]))
        }
        await move(.2)
        await page.mouse.up()
        const previous=policy==='external'?[]:[proposed]
        const expected=policy==='accept'?state(final,[proposed,final],[final]):state(authoritative,previous,[])
        await verify(expected)
        if(policy!=='accept'){
          // Cancellation must release the gesture without making subsequent
          // trusted pointer interaction inert.
          const again=await start(authoritative)
          await again(.05)
          await page.mouse.up()
          const next=multi?[authoritative[0]+5,75]:authoritative+5
          await verify(state(next,[...previous,next],[next]))
        }
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.dragAudit.destroy())}
    })
  }
}
