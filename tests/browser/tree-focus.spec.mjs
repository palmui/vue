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

for (const mode of ['static', 'virtual']) for (const english of [false, true]) {
  test(`TreeView localizes its clear action in ${mode} search, english=${english}`, async ({ page }) => {
    await page.goto('/tests/browser/tree-focus.html?search&' + mode + (english ? '&english' : ''))
    const search = page.getByLabel(english ? 'Search the tree' : 'Поиск по дереву', { exact: true })
    await search.fill('no-such-node')
    await expect(page.getByText(english ? 'No results' : 'Ничего не найдено')).toBeVisible()
    const clear = page.getByRole('button', { name: english ? 'Clear search' : 'Очистить поиск', exact: true })
    await clear.press('Space')
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('treeitem', { name: 'Node 0', exact: true })).toBeFocused()
  })
}
