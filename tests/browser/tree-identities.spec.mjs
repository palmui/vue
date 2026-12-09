import {test,expect} from './coverage-fixture.mjs'

for(const [scenario,count] of [['suffix',6],['utf16',11]]){
  test(`TreeView renders distinct ${scenario} keys with working accessible relationships and keyboard navigation`,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/tree-identities.html?case='+scenario)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const tree=page.getByRole('tree',{name:'Identity tree'})
    await expect(tree.getByRole('treeitem')).toHaveCount(count)
    const identities=await tree.evaluate(root=>{
      const rows=[...root.querySelectorAll('[role=treeitem]')];
      const ids=[...root.querySelectorAll('[id]')].map(element=>element.id);
      return {ids,rows:rows.map(row=>{
        const labels=row.getAttribute('aria-labelledby')?.split(/\s+/)??[];
        const descriptions=row.getAttribute('aria-describedby')?.split(/\s+/)??[];
        const local=row.getRootNode();
        return {labels:labels.map(id=>local.getElementById(id)?.textContent),descriptions:descriptions.map(id=>local.getElementById(id)?.textContent),position:row.getAttribute('aria-posinset'),size:row.getAttribute('aria-setsize')};
      })};
    });
    expect(identities.ids.length).toBeGreaterThanOrEqual(count*2);
    expect(new Set(identities.ids).size).toBe(identities.ids.length);
    expect(identities.rows).toEqual(Array.from({length:count},(_,i)=>({labels:['Row '+i],descriptions:['Description '+i],position:String(i+1),size:String(count)})));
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
    const expected=scenario==='suffix'?['a','a-label','a-description','a-label-description','a%002dlabel','']:['\ud800','\ud801','\udc00','\ufffd','\ud83d\ude00','%d800','\u0000','x y','é','e\u0301',''];
    expect(await page.evaluate(()=>({selected:identityAudit.selected.value,proposals:identityAudit.proposals,activations:identityAudit.activations}))).toEqual({selected:[expected.at(-1)],proposals:[[expected.at(-1)]],activations:[expected.at(-1)]});
    await page.keyboard.press('Home');
    const first=tree.getByRole('treeitem',{name:'Row 0',exact:true});await expect(first).toBeFocused();
    await page.keyboard.press('Enter');await expect(first).toHaveAttribute('aria-selected','true');await expect(last).toHaveAttribute('aria-selected','false');
    expect(await page.evaluate(()=>({selected:identityAudit.selected.value,proposals:identityAudit.proposals,activations:identityAudit.activations}))).toEqual({selected:[expected[0]],proposals:[[expected.at(-1)],[expected[0]]],activations:[expected.at(-1),expected[0]]});
    expect(errors).toEqual([])
  })
}
