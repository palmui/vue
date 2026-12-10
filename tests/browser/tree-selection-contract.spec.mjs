import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.treeSelectionAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
// Literal examples of the public model contract; do not derive expected
// selections from the shared tree algorithms.
const singleInitial={group:'false',a:'true',b:'false',empty:'false',blocked:'false',lazy:'false'}
const checkInitial={...singleInitial,group:'mixed'}
const cases=[
  {name:'no eligible leaves',selection:'check',target:'empty',updates:[],states:checkInitial},
  {name:'already selected',selection:'single',target:'a',updates:[],states:singleInitial},
  {name:'single replacement',selection:'single',target:'b',updates:[['b']],states:{...singleInitial,a:'false',b:'true'}},
  {name:'multiple removal',selection:'multiple',target:'a',updates:[[]],states:{...singleInitial,a:'false'}},
  {name:'multiple addition',selection:'multiple',target:'b',updates:[['a','b']],states:{...singleInitial,b:'true'}},
  {name:'mixed branch cascade',selection:'check',target:'group',updates:[['a','b']],states:{...checkInitial,group:'true',b:'true'}},
  {name:'checked leaf removal',selection:'check',target:'a',updates:[[]],states:{...checkInitial,group:'false',a:'false'}},
  {name:'unloaded provisional leaf',selection:'check',target:'lazy',updates:[['a','lazy']],states:{...checkInitial,lazy:'true'}},
  {name:'disabled leaf',selection:'check',target:'blocked',updates:[],states:checkInitial}
]
for(const mode of ['document','open','closed'])
for(const controlled of [false,true])
for(const virtual of [false,true])
for(const action of ['Space','Enter','click']){
  test('TreeView '+action+' publishes only selection changes in '+mode+' controlled='+controlled+' virtual='+virtual,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/tree-selection-contract.html?'+new URLSearchParams({mode,controlled:String(controlled),virtual:String(virtual)}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    try{
      for(const entry of cases)await test.step(entry.name,async()=>{
        await page.evaluate(({selection,target})=>window.treeSelectionAudit.prepare(selection,target),entry)
        expect(await read(page)).toEqual({updates:[],activated:[],states:entry.selection==='check'?checkInitial:singleInitial})
        if(action==='click')await page.evaluate(()=>window.treeSelectionAudit.click())
        else if(entry.target==='blocked')await page.evaluate(key=>window.treeSelectionAudit.disabledKey(key),action==='Space'?' ':action)
        else await page.keyboard.press(action)
        const expected={updates:entry.updates,states:entry.states,
          activated:action==='Space'||entry.target==='blocked'?[]:[entry.target]}
        await expect.poll(()=>read(page)).toEqual(expected)
        await frames(page)
        expect(await read(page)).toEqual(expected)
      })
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.treeSelectionAudit.destroy())}
  })
}
