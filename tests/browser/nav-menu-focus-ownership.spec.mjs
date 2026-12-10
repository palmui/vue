import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.focusAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const mode of ['document','open','closed']){
  const cases=[
    ...['escape','tab','select','down','up'].flatMap(scenario=>['ordinary','application'].map(action=>({scenario,action}))),
    {scenario:'down',action:'reject'},{scenario:'down',action:'replace'},{scenario:'select',action:'destroy'},
    {scenario:'outside',action:'ordinary'}
  ]
  for(const {scenario,action} of cases){
    test('Vue nav focus ownership in '+mode+' ('+scenario+', '+action+')',async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/nav-menu-focus-ownership.html?'+new URLSearchParams({mode,scenario,action}))
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      const opening=scenario==='down'||scenario==='up'
      try{
        await expect.poll(()=>page.evaluate(()=>window.focusAudit.ready())).toBe(true)
        await page.evaluate(()=>window.focusAudit.prepare())
        expect(await read(page)).toEqual({model:null,open:opening?'docs':'products',updates:[],selections:[],values:[],
          focus:opening?'Products':scenario==='tab'?'Last action':'First action',retired:false})
        if(scenario==='outside')await page.evaluate(()=>window.focusAudit.focusOutside())
        else await page.keyboard.press({escape:'Escape',tab:'Tab',select:'Enter',down:'ArrowDown',up:'ArrowUp'}[scenario])
        const destroying=action==='destroy',chosen=scenario==='select'
        const expected={model:chosen&&!destroying?'first':null,
          open:destroying?'products':action==='reject'?'docs':action==='replace'?'other':opening?'products':null,
          updates:destroying?[]:[opening?'products':null],selections:chosen?['first']:[],values:chosen&&!destroying?['first']:[],
          focus:action==='application'||destroying||scenario==='outside'?'Application target':
            action==='reject'||action==='replace'?'Products':scenario==='tab'?'Docs':opening?(scenario==='up'?'Last action':'First action'):'Products',
          retired:destroying}
        if(opening)await expect.poll(()=>page.evaluate(()=>window.focusAudit.ready())).toBe(true)
        await expect.poll(()=>read(page)).toEqual(expected)
        await frames(page)
        expect(await read(page)).toEqual(expected)
        expect(errors).toEqual([])
      }finally{await page.evaluate(()=>window.focusAudit.destroy())}
    })
  }
}
