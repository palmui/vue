import {test,expect} from './coverage-fixture.mjs'

for(const action of ['keyboard','pointer']){
  test(`Virtual TreeView preserves application focus after ${action} activation`,async({page})=>{
    await page.goto('/tests/browser/tree-focus.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const tree=page.getByRole('tree',{name:'Focus tree'})
    const first=tree.getByRole('treeitem',{name:'Node 0',exact:true})
    const target=tree.getByRole('treeitem',{name:'Node 1',exact:true})
    await first.focus()
    await page.keyboard.press('End')
    const last=tree.getByRole('treeitem',{name:'Node 99',exact:true})
    await expect(last).toBeFocused()
    // A virtualizer may retain a focused offscreen row; focus alone does not prove scrolling.
    await expect(last).toBeInViewport({ratio:1})
    await page.keyboard.press('Home')
    await expect(first).toBeFocused()
    await expect(first).toBeInViewport({ratio:1})
    await page.keyboard.press('ArrowDown')
    await expect(target).toBeFocused()
    await expect(target).toBeInViewport({ratio:1})
    if(action==='keyboard')await page.keyboard.press('Enter')
    else await target.click()
    await expect(target).toHaveAttribute('aria-selected','true')
    expect(await page.evaluate(()=>window.focusAudit.activated)).toEqual(['1'])
    await expect(page.getByRole('button',{name:'External action'})).toBeFocused()
  })
}
