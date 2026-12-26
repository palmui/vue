import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>treeSelection.read())
async function setup(page,options){
  await page.goto('/tests/browser/tree-programmatic-cardinality.html')
  await expect(page.locator('body')).toHaveAttribute('data-ready','true')
  await page.evaluate(options=>treeSelection.mount(options),options)
}
const yes=['true','true'],no=['false','false']
const base={a:no,b:no,parent:no,lazy:no}
for(const mode of ['default','single','multiple'])for(const controlled of [false,true])for(const virtual of [false,true]){
  const multi=mode==='multiple',multiple=multi?'true':null
  test(`Vue TreeView programmatic cardinality: ${mode}, controlled=${controlled}, virtual=${virtual}`,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const initial=['unknown','b','b','a']
    await setup(page,{mode,controlled,virtual,initial})
    try{
      expect(await read(page)).toEqual({model:initial,updates:[],activated:[],multiple,rows:{...base,a:multi?yes:no,b:yes}})
      if(controlled){
        await page.evaluate(()=>treeSelection.setKeys(['unknown','a','b','a']))
        expect(await read(page)).toEqual({model:['unknown','a','b','a'],updates:[],activated:[],multiple,rows:{...base,a:yes,b:multi?yes:no}})
        await page.evaluate(()=>treeSelection.setKeys(['unknown']))
        expect(await read(page)).toEqual({model:['unknown'],updates:[],activated:[],multiple,rows:base})
        await page.evaluate(keys=>treeSelection.setKeys(keys),initial)
      }
      await page.evaluate(()=>treeSelection.focus('a'))
      await page.keyboard.press('Enter')
      // Multiple mode keeps its existing pending-key semantics.
      const keys=multi?['unknown','b']:['a']
      await expect.poll(()=>read(page)).toEqual({model:controlled?keys:initial,updates:[keys],activated:['a'],multiple,
        rows:{...base,a:multi?no:yes,b:multi?yes:no}})
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>treeSelection.destroy())}
  })
}
for(const virtual of [false,true]){
  test(`Vue TreeView normalizes against the loaded topology, virtual=${virtual}`,async({page})=>{
    const initial=['future','b','a']
    await setup(page,{mode:'single',controlled:true,virtual,initial})
    try{
      expect(await read(page)).toMatchObject({model:initial,rows:{...base,b:yes},updates:[]})
      await page.evaluate(()=>treeSelection.focus('lazy'))
      await page.keyboard.press('ArrowRight')
      await expect.poll(()=>page.evaluate(()=>treeSelection.loadPending())).toBe(true)
      await page.evaluate(()=>treeSelection.resolveLazy())
      await expect.poll(()=>read(page)).toEqual({model:initial,updates:[],activated:[],multiple:null,rows:{...base,future:yes}})
      await page.evaluate(()=>treeSelection.setMode('multiple'))
      await expect.poll(()=>read(page)).toMatchObject({model:initial,updates:[],multiple:'true',rows:{...base,a:yes,b:yes,future:yes}})
      await page.evaluate(()=>treeSelection.setMode('single'))
      await expect.poll(()=>read(page)).toMatchObject({model:initial,updates:[],multiple:null,rows:{...base,future:yes}})
    }finally{await page.evaluate(()=>treeSelection.destroy())}
  })
}
