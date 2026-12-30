import {test, expect} from './coverage-fixture.mjs'

const scenarios = ['document','open','closed'].flatMap(mode => [
  ...['outside','actions'].flatMap(position => ['ordinary','negative','hidden','disabled'].map(kind => ({mode,position,kind}))),
  {mode,position:'outside',kind:'none'},
  {mode,position:'actions',kind:'negative',handoff:true},
])
for(const {mode,position,kind,handoff=false} of scenarios){
  test(`NavMenu terminal Tab in ${mode}, ${position}, ${kind}${handoff?' with application handoff':''}`, async ({page})=>{
    const query=new URLSearchParams({mode,position,kind})
    if(handoff)query.set('handoff','')
    await page.goto('/tests/browser/nav-menu-terminal-tab.html?'+query)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const read=()=>page.evaluate(()=>terminalTab.read())
    const focusTrigger=()=>page.evaluate(()=>terminalTab.focusTrigger())
    const expected=kind==='ordinary'?'Candidate':'Next control'

    await focusTrigger()
    await page.keyboard.press('Tab')
    expect(await read()).toEqual({focus:expected,expanded:'false',updates:[],selections:[]})

    await focusTrigger()
    await page.keyboard.press('ArrowDown')
    await expect.poll(async()=>(await read()).focus).toBe('First entry')
    await page.keyboard.press('End')
    expect(await read()).toEqual({focus:'Last entry',expanded:'true',updates:['products'],selections:[]})
    await page.keyboard.press('Tab')
    expect(await read()).toEqual({focus:handoff?'Application target':expected,expanded:'false',updates:['products',null],selections:[]})
  })
}
