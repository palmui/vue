import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/select-identity.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});
test('Vue select removes NaN without conflating number and string values',async({page})=>{
 const multi=page.locator('#multi');
 await multi.getByRole('button',{name:'Удалить Not a number'}).click();
 expect(await page.evaluate(()=>api.multi())).toEqual([0,'0']);
 await multi.getByRole('combobox').click();
 await multi.getByRole('option',{name:'Not a number'}).click();
 expect(await page.evaluate(()=>api.multi())).toEqual([0,'0',NaN]);
});
test('Vue cascade expands a NaN key and selects the intended typed child',async({page})=>{
 const cascade=page.locator('#cascade');
 await cascade.getByRole('combobox').click();
 await cascade.getByRole('button',{name:'Открыть Branch'}).click();
 await cascade.getByRole('button',{name:'Text zero',exact:true}).click();
 expect(await page.evaluate(()=>api.cascade())).toBe('0');
});

test('virtual select exposes only mounted active descendants and updated filtered set sizes',async({page})=>{
 const box=page.locator('#virtual');
 const trigger=box.getByRole('combobox'),search=box.locator('.search-input'),list=box.getByRole('listbox');
 await trigger.click();
 await expect(search).toBeFocused();
 const first=list.getByRole('option',{name:'Row 000',exact:true});
 await expect(first).toHaveAttribute('aria-setsize','160');
 await search.press('ArrowDown');
 const active=await first.getAttribute('id');
 expect(active).toBeTruthy();
 await expect(trigger).toHaveAttribute('aria-activedescendant',active);
 await expect(search).toHaveAttribute('aria-activedescendant',active);
 expect(await first.evaluate(el=>el.getRootNode().getElementById(el.id)===el)).toBe(true);
 const original=await first.elementHandle();
 try{
 await expect.poll(()=>list.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeGreaterThan(1000);
 await list.evaluate(el=>{el.scrollTop=el.scrollHeight;el.dispatchEvent(new Event('scroll'))});
 await expect(first).toHaveCount(0);
 expect(await original.evaluate(el=>el.isConnected)).toBe(false);
 await expect(trigger).not.toHaveAttribute('aria-activedescendant');
 await expect(search).not.toHaveAttribute('aria-activedescendant');
 await search.fill('Row 00');
 await expect(list.getByRole('option')).toHaveText(Array.from({length:10},(_,i)=>'Row 00'+i));
 const metadata=await list.getByRole('option').evaluateAll(nodes=>nodes.map(el=>({position:el.getAttribute('aria-posinset'),size:el.getAttribute('aria-setsize'),id:el.id,local:el.getRootNode().getElementById(el.id)===el})));
 expect(metadata.map(({position,size,local})=>[position,size,local])).toEqual(Array.from({length:10},(_,i)=>[String(i+1),'10',true]));
 expect(new Set(metadata.map(row=>row.id)).size).toBe(10);
 await search.press('ArrowDown');
 await expect(search).toHaveAttribute('aria-activedescendant',await first.getAttribute('id'));
 const current=await first.elementHandle();
 try{
  expect(await current.evaluate((el,old)=>el!==old,original)).toBe(true);
  await search.press('Escape');
  await expect(trigger).not.toHaveAttribute('aria-activedescendant');
  await expect(trigger).toBeFocused();
  // The leaving listbox is hidden from assistive technology before its rows are removed.
  await expect(list).toHaveCount(0);
  await expect.poll(()=>current.evaluate(el=>el.isConnected)).toBe(false);
 }finally{await current.dispose();}
 }finally{await original.dispose();}
});

test('select respects canceled and modified keyboard events in the search field',async({page})=>{
 const box=page.locator('#virtual'),trigger=box.getByRole('combobox'),search=box.locator('.search-input');
 await trigger.click();
 await search.press('ArrowDown');
 await search.evaluate(el=>el.addEventListener('keydown',event=>event.preventDefault(),{once:true}));
 await search.press('Enter');
 await expect(trigger).toHaveAttribute('aria-expanded','true');
 await search.press('Alt+Enter');
 await expect(trigger).toHaveAttribute('aria-expanded','true');
 await search.press('Enter');
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 await expect(trigger).toContainText('Row 000');
});

test('custom Vue search ranks only canonical options without mutating its source or enabling disabled records',async({page})=>{
 const box=page.locator('#ranked'),trigger=box.getByRole('combobox'),search=box.locator('.search-input'),list=box.getByRole('listbox');
 await trigger.click();
 await search.fill('rank');
 await expect(list.getByRole('option')).toHaveText(['Beta','Alpha','Disabled']);
 await expect(list.getByRole('option',{name:'Disabled',exact:true})).toHaveAttribute('aria-disabled','true');
 await search.fill('');
 await expect(list.getByRole('option')).toHaveText(['Alpha','Beta','Disabled']);
 await search.fill('rank');
 await search.press('ArrowDown');await search.press('Enter');
 await expect(trigger).toContainText('Beta');
 expect(await page.evaluate(()=>window.api.ranked())).toBe('b');
});

test('replacing Vue options preserves highlighted identity or clears an obsolete target',async({page})=>{
 const box=page.locator('#ranked'),trigger=box.getByRole('combobox'),search=box.locator('.search-input'),list=box.getByRole('listbox');
 await trigger.click();
 await search.press('ArrowDown');
 await page.evaluate(()=>window.api.replaceRanked([{value:'b',label:'Beta'},{value:'a',label:'Alpha updated'}]));
 const alpha=list.getByRole('option',{name:'Alpha updated'});
 await expect(alpha).toBeVisible();
 await expect(search).toHaveAttribute('aria-activedescendant',await alpha.getAttribute('id'));
 await page.evaluate(()=>window.api.replaceRanked([{value:'b',label:'Beta'},{value:'a',label:'Alpha disabled',disabled:true}]));
 await expect(search).not.toHaveAttribute('aria-activedescendant');
 await search.press('Enter');
 await expect(trigger).toHaveAttribute('aria-expanded','true');
 expect(await page.evaluate(()=>window.api.ranked())).toBeNull();
 await search.press('ArrowDown');await search.press('Enter');
 expect(await page.evaluate(()=>window.api.ranked())).toBe('b');
});

test('Vue virtual list keeps its rendered window and scroll when option labels refresh',async({page})=>{
 const box=page.locator('#virtual'),trigger=box.getByRole('combobox'),search=box.locator('.search-input'),list=box.getByRole('listbox');
 await trigger.click();
 await expect(search).toBeFocused();
 await expect.poll(()=>list.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeGreaterThan(1000);
 await list.evaluate(el=>{el.scrollTop=1600;el.dispatchEvent(new Event('scroll'))});
 const first=list.locator('[data-option-index]').first();
 await expect.poll(async()=>Number(await first.getAttribute('data-option-index'))).toBeGreaterThan(10);
 const original=await list.evaluateHandle(el=>new Map([...el.querySelectorAll('[data-option-index]')].map(row=>[row.dataset.optionIndex,row])));
 const read=()=>list.evaluate(el=>({top:el.scrollTop,first:Number(el.querySelector('[data-option-index]').dataset.optionIndex),keys:[...el.querySelectorAll('[data-option-index]')].map(row=>row.dataset.optionIndex)}));
 const before=await read();
 try{
 await page.evaluate(()=>window.api.refreshVirtual());
 await expect(first).toHaveText('Updated '+String(before.first).padStart(3,'0'));
 await expect.poll(read).toEqual(before);
 expect(await list.evaluate((el,initial)=>[...el.querySelectorAll('[data-option-index]')].every(row=>initial.get(row.dataset.optionIndex)===row),original)).toBe(true);
 await search.fill('Updated 000');
 await expect(list.getByRole('option')).toHaveCount(1);
 await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBe(0);
 await search.press('ArrowDown');await search.press('Enter');
 await expect(trigger).toContainText('Updated 000');
 expect(await original.evaluate(nodes=>[...nodes.values()].every(row=>!row.isConnected))).toBe(true);
 }finally{await original.dispose();}
});

test('Vue nullable virtual typeahead includes the empty row in geometry and accessible set positions',async({page})=>{
 const box=page.locator('#nullable-scale'),trigger=box.getByRole('combobox'),list=box.getByRole('listbox');
 await trigger.click();
 const empty=list.locator('[data-empty-option]');
 await expect(empty).toBeFocused();
 await expect(empty).toHaveAttribute('aria-posinset','1');
 await expect(empty).toHaveAttribute('aria-setsize','10001');
 const emptyId=await empty.getAttribute('id');
 expect(emptyId).toBeTruthy();
 await expect(trigger).toHaveAttribute('aria-activedescendant',emptyId);
 const first=list.getByRole('option',{name:'Scale 0',exact:true});
 await expect(first).toHaveAttribute('aria-posinset','2');
 await expect(first).toHaveAttribute('aria-setsize','10001');
 await page.keyboard.press('End');
 const last=list.getByRole('option',{name:'Scale 9999',exact:true});
 await expect(last).toBeFocused();
 await expect(last).toHaveAttribute('aria-posinset','10001');
 await expect(last).toHaveAttribute('aria-setsize','10001');
 await expect(trigger).toHaveAttribute('aria-activedescendant',await last.getAttribute('id'));
 await expect(last).toBeInViewport({ratio:1});
 const windowState=await list.evaluate(el=>{
  const rows=[...el.querySelectorAll('[role=option]')];
  return {rows:rows.map(row=>({id:row.id,label:row.textContent.trim(),position:Number(row.getAttribute('aria-posinset')),size:Number(row.getAttribute('aria-setsize'))})),scroll:el.scrollTop,extent:el.scrollHeight,viewport:el.clientHeight};
 });
 expect(windowState.rows.length).toBeLessThan(80);
 expect(windowState.scroll).toBeGreaterThan(100000);
 expect(windowState.extent-windowState.scroll-windowState.viewport).toBeLessThanOrEqual(1);
 expect(windowState.rows.every(row=>row.id.length>0)).toBe(true);
 expect(new Set(windowState.rows.map(row=>row.id)).size).toBe(windowState.rows.length);
 // The nullable option has its own logical position (1). It may remain
 // mounted outside the scrolling data window; only the data rows form a
 // contiguous suffix of the complete option set.
 const emptyRows=windowState.rows.filter(row=>row.id===emptyId);
 expect(emptyRows.length).toBeLessThanOrEqual(1);
 for(const row of emptyRows)expect({position:row.position,size:row.size}).toEqual({position:1,size:10001});
 const tail=windowState.rows.filter(row=>row.id!==emptyId);
 expect(tail.length).toBeGreaterThan(1);
 expect(tail.map(({label,position,size})=>({label,position,size}))).toEqual(
  Array.from({length:tail.length},(_,i)=>{
   const value=10000-tail.length+i;
   return {label:'Scale '+value,position:value+2,size:10001};
  }),
 );
 await page.keyboard.press('ArrowUp');
 await expect(list.getByRole('option',{name:'Scale 9998',exact:true})).toBeFocused();
 await page.keyboard.press('Enter');
 await expect(trigger).toHaveAttribute('aria-expanded','false');
 expect(await page.evaluate(()=>window.api.nullable())).toBe(9998);
 await expect(list).toHaveCount(0);
});

test('Vue select removes fixed virtual row heights when virtualization is disabled',async({page})=>{
 await page.evaluate(()=>window.api.setNullableOptions(100));
 const box=page.locator('#nullable-scale'),trigger=box.getByRole('combobox'),list=box.getByRole('listbox');
 await trigger.click();
 const first=list.getByRole('option',{name:'Scale 0',exact:true});
 await expect.poll(()=>first.evaluate(el=>el.style.height)).not.toBe('');
 const original=await first.elementHandle();
 try{
 await page.evaluate(()=>window.api.setNullableVirtual(false));
 await expect(list.getByRole('option')).toHaveCount(101);
 await expect.poll(()=>first.evaluate(el=>el.style.height)).toBe('');
 await expect.poll(()=>list.locator('[data-empty-option]').evaluate(el=>el.style.height)).toBe('');
 await page.evaluate(()=>window.api.setNullableVirtual(true));
 await expect.poll(()=>list.getByRole('option').count()).toBeLessThan(80);
 await expect.poll(()=>first.evaluate(el=>el.style.height)).not.toBe('');
 await expect(first).toHaveAttribute('aria-posinset','2');
 await page.keyboard.press('Escape');
 await expect(list).toHaveCount(0);
 await expect.poll(()=>original.evaluate(node=>node.isConnected)).toBe(false);
 }finally{await original.dispose();}
});

for(const variant of ['default','typeahead']){
 for(const [initialFont,font,customHeight] of [[14,14,undefined],[32,32,undefined],[14,32,undefined],[32,14,undefined],[14,32,72]]){
  test('Vue virtual '+variant+' fits text and retains its scroll anchor at '+initialFont+'→'+font+'px, requested height '+(customHeight??'default'),async({page})=>{
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.evaluate(config=>window.mountFontSelect(config),{variant,font:initialFont,customHeight});
   const box=page.locator('#select-font-audit'),trigger=box.getByRole('combobox'),list=box.getByRole('listbox');
   const expectedHeight=size=>Math.max(customHeight??(variant==='typeahead'?32:44),Math.ceil(size*1.5+8));
   const sample=()=>page.evaluate(()=>window.fontProbe.sample());
   try{
    await trigger.click();
    await expect.poll(sample).toMatchObject({height:expectedHeight(initialFont),contained:true});
    await page.evaluate(()=>window.fontProbe.scroll(3200));
    const first=String(Math.floor((3200-4)/expectedHeight(initialFont)));
    await expect.poll(sample).toMatchObject({first});
    const before=await sample();expect(before.rows).toBeLessThan(50);
    await page.evaluate(size=>window.fontProbe.setFont(size),font);
    await expect.poll(sample).toMatchObject({height:expectedHeight(font),contained:true,first});
    const after=await sample();expect(after.rows).toBeLessThan(50);
    expect(errors).toEqual([]);
   }finally{await page.evaluate(()=>window.fontProbe?.destroy());}
   await expect(list).toHaveCount(0);
  });
 }
}
