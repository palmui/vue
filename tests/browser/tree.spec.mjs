import {test,expect} from './coverage-fixture.mjs'
test.beforeEach(async({page})=>{await page.goto('/tests/browser/tree.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true')})
test('Vue tree uses shared duplicate validation, retry and cascade loading',async({page})=>{
 const branch=page.getByRole('treeitem',{name:'Lazy branch',exact:true})
 await branch.focus();await page.keyboard.press('Space');await expect(branch).toHaveAttribute('aria-checked','true')
 await page.keyboard.press('ArrowRight');await expect(branch).toHaveAttribute('aria-busy','true')
 expect(await page.evaluate(()=>({requests:api.requests.map(r=>[r.id,r.signal.aborted]),checked:api.checked()}))).toEqual({requests:[['lazy',false]],checked:['lazy']})
 await page.evaluate(()=>api.requests[0].resolve([{id:'candidate',label:'Uncommitted child'},{id:'existing',label:'Duplicate'}]))
 await expect(page.getByRole('button',{name:'Retry'})).toBeVisible()
 expect(await page.evaluate(()=>({errors:api.errors,checked:api.checked()}))).toEqual({errors:['lazy'],checked:['lazy']})
 await expect(page.getByRole('treeitem',{name:'Uncommitted child'})).toHaveCount(0)
 await expect(page.getByRole('treeitem',{name:'Existing',exact:true})).toHaveCount(1)
 await page.getByRole('button',{name:'Retry'}).click();await expect(branch).toHaveAttribute('aria-busy','true')
 expect(await page.evaluate(()=>api.requests.map(r=>r.id))).toEqual(['lazy','lazy'])
 await page.evaluate(()=>api.requests[1].resolve([{id:'child',label:'Loaded child'}]))
 await expect(page.getByRole('treeitem',{name:'Loaded child'})).toHaveAttribute('aria-checked','true')
 expect(await page.evaluate(()=>({checked:api.checked(),errors:api.errors}))).toEqual({checked:['child'],errors:['lazy']})
 await expect(page.getByRole('button',{name:'Retry'})).toHaveCount(0)
 await expect(branch).not.toHaveAttribute('aria-busy','true')
})
test('replacing tree data and unmounting cancel old requests',async({page})=>{
 const branch=page.getByRole('treeitem',{name:'Lazy branch',exact:true})
 await branch.focus();await page.keyboard.press('ArrowRight');await expect(branch).toHaveAttribute('aria-busy','true')
 await page.evaluate(()=>api.replace())
 const replacement=page.getByRole('treeitem',{name:'Replacement'})
 await expect(replacement).toHaveAttribute('aria-busy','true')
 expect(await page.evaluate(()=>api.requests.map(r=>[r.id,r.signal.aborted]))).toEqual([['lazy',true],['lazy',false]])
 await replacement.focus();await page.keyboard.press('Space')
 const before=await page.evaluate(()=>({checked:api.checked(),changes:api.changes.slice(),errors:api.errors.slice()}))
 expect(before.checked).toEqual(['lazy'])
 await page.evaluate(async()=>{api.requests[0].resolve([{id:'stale',label:'Stale child'}]);await new Promise(resolve=>setTimeout(resolve,0))})
 await expect(page.getByRole('treeitem',{name:'Stale child'})).toHaveCount(0)
 await expect(replacement).toHaveAttribute('aria-busy','true')
 await expect(replacement).toHaveAttribute('aria-checked','true')
 expect(await page.evaluate(()=>({checked:api.checked(),changes:api.changes,errors:api.errors}))).toEqual(before)
 await page.evaluate(()=>api.destroy())
 expect(await page.evaluate(()=>api.requests[1].signal.aborted)).toBe(true)
 const retired=await page.evaluate(()=>({changes:api.changes.slice(),errors:api.errors.slice()}))
 await page.evaluate(async()=>{api.requests[1].reject(new Error('late obsolete failure'));await new Promise(resolve=>setTimeout(resolve,0))})
 await expect(page.getByRole('treeitem')).toHaveCount(0)
 expect(await page.evaluate(()=>({changes:api.changes,errors:api.errors}))).toEqual(retired)
})

test('Vue tree windows 10000 rows, preserves offscreen focus and handles empty and disabled keys',async({page})=>{
 await page.evaluate(()=>window.mountScale());
 const root=page.getByRole('tree',{name:'Scale tree'}),first=root.getByRole('treeitem',{name:'Scale 0',exact:true}),last=root.getByRole('treeitem',{name:'Scale 9999',exact:true});
 try {
  await expect(first).toBeVisible();
  const initial=await root.getByRole('treeitem').count();
  await first.focus();await page.keyboard.press('End');await expect(last).toBeFocused();
  const end=await root.getByRole('treeitem').count(),scroll=await root.evaluate(el=>el.scrollTop);
  await page.keyboard.press('ArrowUp');const previous=root.getByRole('treeitem',{name:'Scale 9997',exact:true});await expect(previous).toBeFocused();
  await root.evaluate(el=>el.scrollTop=0);await expect(first).toBeAttached();await expect(previous).toBeFocused();
  const pinned=await root.getByRole('treeitem').count();
  await page.keyboard.press('Home');await expect(first).toBeFocused();
  await page.evaluate(()=>window.scale.resize(180));await expect(first).toBeFocused();
  await page.keyboard.press('End');await expect(last).toBeFocused();
  await page.evaluate(()=>window.scale.disableLast());await expect(first).toBeFocused();
  const metrics={mountMs:await page.evaluate(()=>window.scale.mountMs),initial,end,pinned,scroll};
  console.log('VUE_TREE_SCALE '+JSON.stringify(metrics));
  expect(scroll).toBeGreaterThan(100000);
  for(const key of ['initial','end','pinned']){
   expect(metrics[key],key).toBeGreaterThan(0);
   expect(metrics[key],key).toBeLessThan(60);
  }
 }finally{await page.evaluate(()=>window.scale?.destroy());}
 await expect(root).toHaveCount(0);
});

async function measureGeometry(page,scenario,parameters={}){
 return page.evaluate(input=>window.measureTreeGeometry(input),{scenario,parameters});
}
function expectViewportCoverage(result){
 // A missing visible row must not be excluded from the adjacency check.
 expect(result.visible.length).toBeGreaterThan(0);
 expect(result.visible[0].top).toBeLessThanOrEqual(.02);
 expect(result.visible.at(-1).bottom).toBeGreaterThanOrEqual(result.viewport-.02);
 for(const [index,row] of result.visible.entries()){
  expect(Number.isFinite(row.height)).toBe(true);
  expect(row.height).toBeGreaterThan(0);
  if(index){
   expect(row.id).toBe(result.visible[index-1].id+1);
   expect(Math.abs(row.top-result.visible[index-1].bottom)).toBeLessThanOrEqual(.02);
  }
 }
}
for(const scale of [.75,1,1.25,1.5,2])for(const rowHeight of [56,56.0625,80.375]){
 test(`Vue virtual rows remain contiguous at scale ${scale} and CSS height ${rowHeight}`,async({page})=>{
  const result=await measureGeometry(page,'geometry',{scale,rowHeight,viewport:1120});
  expectViewportCoverage(result);
  expect(result.rows).toBeGreaterThan(10);
  expect(result.height).toBeCloseTo(scale*rowHeight,3);
  expect(result.error).toBeLessThanOrEqual(.02);
 });
}
test('Vue shrinking a measured row preserves its visible scroll anchor',async({page})=>{
 const result=await measureGeometry(page,'shrink',{rowHeight:120});
 expectViewportCoverage(result.before);expectViewportCoverage(result.after);
 expect(result.before).toMatchObject({first:0,scroll:110});
 expect(result.after).toMatchObject({first:0,height:40});
 expect(result.after.scroll).toBeLessThan(40);
 expect(result.after.error).toBeLessThanOrEqual(.02);
});
test('Vue measures border-box changes with unchanged content size',async({page})=>{
 const result=await measureGeometry(page,'padding');
 expectViewportCoverage(result);
 expect(result.height).toBe(66.5);
 expect(result.error).toBeLessThanOrEqual(.02);
});
test('Vue returning to offscreen rows after a width change uses current geometry',async({page})=>{
 const result=await measureGeometry(page,'width');
 expectViewportCoverage(result);
 expect(result.height).toBe(96);
 expect(result.scroll).toBeGreaterThan(1000);
 expect(result.first).toBeGreaterThan(0);
 expect(result.error).toBeLessThanOrEqual(.02);
 expect(result.rows).toBeLessThan(30);
});
