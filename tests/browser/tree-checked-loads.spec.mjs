import {test,expect} from './coverage-fixture.mjs'

async function open(page,mode='controlled'){
  await page.goto('/tests/browser/tree-checked-loads.html?mode='+mode)
  await expect(page.locator('body')).toHaveAttribute('data-ready','true')
  const tree=page.getByRole('tree',{name:'Cascade tree'})
  const branch=key=>tree.getByRole('treeitem',{name:'Branch '+key,exact:true})
  await expect(branch('A')).toHaveAttribute('aria-busy','true')
  await expect(branch('A')).toHaveAttribute('aria-checked','true')
  if(mode!=='nested'){
    await expect(branch('B')).toHaveAttribute('aria-busy','true')
    await expect(branch('B')).toHaveAttribute('aria-checked','true')
  }
  return tree
}
const child=(tree,key)=>tree.getByRole('treeitem',{name:'Child '+key,exact:true})
async function checkedKeys(page,expected){
  await expect.poll(()=>page.evaluate(()=>[...window.cascade.checked()].sort())).toEqual(expected)
}
for(const [mode,order] of [['controlled',['a','b']],['controlled',['b','a']],['uncontrolled',['a','b']]]){
  test(`TreeView retains both checked branches when ${mode} loads resolve ${order.join(' then ')} in one turn`,async({page})=>{
    const tree=await open(page,mode)
    await page.evaluate(order=>window.cascade.resolveBoth(order),order)
    await expect(child(tree,'A')).toHaveAttribute('aria-checked','true')
    await expect(child(tree,'B')).toHaveAttribute('aria-checked','true')
    await checkedKeys(page,['a-child','b-child'])
  })
}
test('TreeView retains earlier checked children when a later branch finishes',async({page})=>{
  const tree=await open(page)
  await page.evaluate(()=>window.cascade.resolve('a',[{id:'a-child',label:'Child A'}]))
  await expect(child(tree,'A')).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['a-child','b'])
  await page.evaluate(()=>window.cascade.resolve('b',[{id:'b-child',label:'Child B'}]))
  await expect(child(tree,'A')).toHaveAttribute('aria-checked','true')
  await expect(child(tree,'B')).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['a-child','b-child'])
})
test('TreeView honors a deselection made while branches are loading',async({page})=>{
  const tree=await open(page)
  const branch=tree.getByRole('treeitem',{name:'Branch A',exact:true})
  await branch.focus();await page.keyboard.press('Space')
  await expect(branch).toHaveAttribute('aria-checked','false')
  await checkedKeys(page,['b'])
  await page.evaluate(()=>window.cascade.resolveBoth(['a','b']))
  await expect(child(tree,'A')).toHaveAttribute('aria-checked','false')
  await expect(child(tree,'B')).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['b-child'])
})
test('TreeView cascades a checked branch through subsequent nested loading',async({page})=>{
  const tree=await open(page,'nested')
  await page.evaluate(()=>window.cascade.resolve('a',[{id:'nested',label:'Nested branch',hasChildren:true}]))
  const nested=tree.getByRole('treeitem',{name:'Nested branch',exact:true})
  await expect(nested).toHaveAttribute('aria-busy','true')
  await expect(nested).toHaveAttribute('aria-checked','true')
  await page.evaluate(()=>window.cascade.resolve('nested',[{id:'leaf',label:'Leaf'}]))
  await expect(tree.getByRole('treeitem',{name:'Leaf',exact:true})).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['leaf'])
})
test('TreeView keeps a checked empty branch when another branch receives children',async({page})=>{
  const tree=await open(page)
  await page.evaluate(()=>{
    window.cascade.resolve('a',[])
    window.cascade.resolve('b',[{id:'b-child',label:'Child B'}])
  })
  const empty=tree.getByRole('treeitem',{name:'Branch A',exact:true})
  await expect(empty).not.toHaveAttribute('aria-busy','true')
  await expect(empty).toHaveAttribute('aria-checked','true')
  await expect(child(tree,'B')).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['a','b-child'])
})
