import {test, expect} from './coverage-fixture.mjs'

for(const reducedMotion of ['no-preference','reduce'])for(const kind of ['short','overflow','virtual']){
  test(`Escape then Tab leaves the ${kind} Select (${reducedMotion})`,async({page})=>{
    await page.emulateMedia({reducedMotion})
    await page.goto('/tests/browser/select-close-transition.html?'+kind)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const before=page.getByRole('button',{name:'Before'})
    const after=page.getByRole('button',{name:'After'})
    const trigger=page.getByRole('combobox',{name:'Options'})
    const popup=page.locator('.palm-ui-selectbox-dropdown')
    const state=()=>page.evaluate(()=>selectLeaveAudit.state())

    await before.focus()
    await page.keyboard.press('Tab')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(after).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toBeVisible()
    await expect.poll(async()=>{
      const {height,total}=await page.evaluate(()=>selectLeaveAudit.geometry())
      return height>0&&((total>height)===(kind!=='short'))
    }).toBe(true)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Tab')

    const observed=await state()
    expect(observed.tab.at(-1)).toMatchObject({trusted:true,triggerFocused:true})
    if(reducedMotion==='no-preference')expect(observed.tab.at(-1)).toMatchObject({mounted:true,leaving:true})
    await expect(after).toBeFocused()
    await expect(popup).toHaveCount(0)
    await expect(after).toBeFocused()
    expect(observed).toMatchObject({model:0,updates:[],changes:[]})

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toBeVisible()
    await expect(page.getByRole('option',{name:'Option 1',exact:true})).toHaveAttribute('aria-selected','true')
    expect(await state()).toMatchObject({model:0,updates:[],changes:[]})
  })
}
