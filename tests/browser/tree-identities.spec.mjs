import {test,expect} from './coverage-fixture.mjs'

for(const [scenario,count] of [['suffix',6],['utf16',11]]){
  test(`TreeView renders distinct ${scenario} keys with working accessible relationships and keyboard navigation`,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/tree-identities.html?case='+scenario)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const tree=page.getByRole('tree',{name:'Identity tree'})
    await expect(tree.getByRole('treeitem')).toHaveCount(count)
    const ids=await tree.evaluate(root=>Array.from(root.querySelectorAll('[id]'),element=>element.id))
    expect(new Set(ids).size).toBe(ids.length)
    for(let i=0;i<count;i++){
      const row=tree.getByRole('treeitem',{name:'Row '+i,exact:true})
      await expect(row).toHaveAccessibleDescription('Description '+i)
    }
    await tree.getByRole('treeitem',{name:'Row 0',exact:true}).focus()
    for(let i=1;i<count;i++){
      await page.keyboard.press('ArrowDown')
      await expect(tree.getByRole('treeitem',{name:'Row '+i,exact:true})).toBeFocused()
    }
    const last=tree.getByRole('treeitem',{name:'Row '+(count-1),exact:true})
    await expect(last).toHaveAttribute('aria-selected','false')
    await page.keyboard.press('Enter')
    await expect(last).toHaveAttribute('aria-selected','true')
    expect(errors).toEqual([])
  })
}
