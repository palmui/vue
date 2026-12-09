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
  await expect.poll(()=>page.evaluate(()=>window.cascade.trace())).toEqual({requests:mode==='nested'?['a']:['a','b'],proposals:[],errors:[]})
  return tree
}
const child=(tree,key)=>tree.getByRole('treeitem',{name:'Child '+key,exact:true})
async function checkedKeys(page,expected){
  await expect.poll(()=>page.evaluate(()=>[...window.cascade.checked()].sort())).toEqual(expected)
}
async function settledTrace(page){
  return page.evaluate(async()=>{
    await new Promise(resolve=>setTimeout(resolve,0))
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    return window.cascade.trace()
  })
}
async function verifyLoadedBranch(tree,key){
  const branch=tree.getByRole('treeitem',{name:'Branch '+key,exact:true})
  const node=child(tree,key)
  await expect(branch).not.toHaveAttribute('aria-busy','true')
  await expect(branch).toHaveAttribute('aria-expanded','true')
  await expect(node).toHaveAttribute('aria-level','2')
  await expect(node).toHaveAttribute('aria-posinset','1')
  await expect(node).toHaveAttribute('aria-setsize','1')
  await expect(node).toBeVisible()
}
async function verifyConcurrentReconciliation(page){
  const trace=await settledTrace(page)
  expect(trace.requests).toEqual(['a','b'])
  expect(trace.errors).toEqual([])
  expect(trace.proposals.length).toBeGreaterThan(0)
  // Either one atomic update or separate updates are valid, but no
  // proposal may drop a checked branch or revert an adopted child.
  let previous=['a','b']
  for(const proposal of trace.proposals){
    expect(proposal).toHaveLength(2)
    expect(proposal).not.toEqual(previous)
    for(const key of ['a','b']){
      expect(proposal.filter(id=>id===key||id===key+'-child')).toHaveLength(1)
      if(previous.includes(key+'-child'))expect(proposal).toContain(key+'-child')
    }
    previous=proposal
  }
  expect(previous).toEqual(['a-child','b-child'])
}
for(const [mode,order] of [['controlled',['a','b']],['controlled',['b','a']],['uncontrolled',['a','b']]]){
  test(`TreeView retains both checked branches when ${mode} loads resolve ${order.join(' then ')} in one turn`,async({page})=>{
    const tree=await open(page,mode)
    await page.evaluate(order=>window.cascade.resolveBoth(order),order)
    await expect(child(tree,'A')).toHaveAttribute('aria-checked','true')
    await expect(child(tree,'B')).toHaveAttribute('aria-checked','true')
    await checkedKeys(page,['a-child','b-child'])
    await verifyLoadedBranch(tree,'A')
    await verifyLoadedBranch(tree,'B')
    await verifyConcurrentReconciliation(page)
  })
}
test('TreeView retains earlier checked children when a later branch finishes',async({page})=>{
  const tree=await open(page)
  await page.evaluate(()=>window.cascade.resolve('a',[{id:'a-child',label:'Child A'}]))
  await expect(child(tree,'A')).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['a-child','b'])
  await verifyLoadedBranch(tree,'A')
  await expect(tree.getByRole('treeitem',{name:'Branch B',exact:true})).toHaveAttribute('aria-busy','true')
  expect(await settledTrace(page)).toEqual({requests:['a','b'],proposals:[['a-child','b']],errors:[]})
  await page.evaluate(()=>window.cascade.resolve('b',[{id:'b-child',label:'Child B'}]))
  await expect(child(tree,'A')).toHaveAttribute('aria-checked','true')
  await expect(child(tree,'B')).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['a-child','b-child'])
  await verifyLoadedBranch(tree,'B')
  expect(await settledTrace(page)).toEqual({requests:['a','b'],proposals:[['a-child','b'],['a-child','b-child']],errors:[]})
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
  await verifyLoadedBranch(tree,'A')
  await verifyLoadedBranch(tree,'B')
  expect(await settledTrace(page)).toEqual({requests:['a','b'],proposals:[['b'],['b-child']],errors:[]})
})
test('TreeView cascades a checked branch through subsequent nested loading',async({page})=>{
  const tree=await open(page,'nested')
  await page.evaluate(()=>window.cascade.resolve('a',[{id:'nested',label:'Nested branch',hasChildren:true}]))
  const nested=tree.getByRole('treeitem',{name:'Nested branch',exact:true})
  await expect(nested).toHaveAttribute('aria-busy','true')
  await expect(nested).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['nested'])
  expect(await settledTrace(page)).toEqual({requests:['a','nested'],proposals:[['nested']],errors:[]})
  await page.evaluate(()=>window.cascade.resolve('nested',[{id:'leaf',label:'Leaf'}]))
  await expect(tree.getByRole('treeitem',{name:'Leaf',exact:true})).toHaveAttribute('aria-checked','true')
  await checkedKeys(page,['leaf'])
  await expect(nested).not.toHaveAttribute('aria-busy','true')
  await expect(tree.getByRole('treeitem',{name:'Leaf',exact:true})).toHaveAttribute('aria-level','3')
  expect(await settledTrace(page)).toEqual({requests:['a','nested'],proposals:[['nested'],['leaf']],errors:[]})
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
  await verifyLoadedBranch(tree,'B')
  expect(await settledTrace(page)).toEqual({requests:['a','b'],proposals:[['a','b-child']],errors:[]})
})
