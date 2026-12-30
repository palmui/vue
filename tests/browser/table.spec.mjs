import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/table.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});
const ascending={key:'value',direction:'ascending'},descending={key:'value',direction:'descending'};
const initial=['item10','item2','—'],sorted=['item2','item10','—'];
const read=page=>page.evaluate(()=>({sort:api.sort(),selected:api.selected(),sortEvents:api.sortEvents,selectionEvents:api.selectionEvents}));

test('Vue table cycles local sorting, preserves focused row identity and restores source order',async({page})=>{
 const header=page.getByRole('button',{name:'Value',exact:true}),column=page.getByRole('columnheader',{name:'Value',exact:true}),cells=page.locator('tbody tr td:last-child');
 const row=page.getByRole('checkbox',{name:'Выбрать строку 1',exact:true});
 await expect(cells).toHaveText(initial);
 await expect(column).not.toHaveAttribute('aria-sort');
 await row.focus();await expect(row).toBeFocused();
 const original=await row.elementHandle();
 try{
  await page.evaluate(sort=>api.setSort(sort),ascending);
  await expect(cells).toHaveText(sorted);
  await expect(column).toHaveAttribute('aria-sort','ascending');
  await expect(row).toBeFocused();
  expect(await row.evaluate((element,node)=>element===node,original)).toBe(true);
  await expect.poll(()=>read(page)).toEqual({sort:ascending,selected:[99],sortEvents:[],selectionEvents:[]});
  await header.click();
  await expect(cells).toHaveText(initial);await expect(column).toHaveAttribute('aria-sort','descending');
  await expect(header).toBeFocused();
  await header.click();
  await expect(cells).toHaveText(initial);await expect(column).not.toHaveAttribute('aria-sort');
  await header.click();
  await expect(cells).toHaveText(sorted);await expect(column).toHaveAttribute('aria-sort','ascending');
  await expect.poll(()=>read(page)).toEqual({sort:ascending,selected:[99],sortEvents:[descending,null,ascending],selectionEvents:[]});
 }finally{await original.dispose();}
});

test('Vue table selects only current-page rows and reports hidden keys to bulk actions',async({page})=>{
 const all=page.getByRole('checkbox',{name:'Выбрать все видимые строки'});
 const row=id=>page.getByRole('checkbox',{name:'Выбрать строку '+id,exact:true});
 const bulk=page.getByRole('status',{name:'Bulk selection'});
 const verify=async(keys,visible,events)=>{
  await expect.poll(()=>read(page)).toEqual({sort:null,selected:keys,sortEvents:[],selectionEvents:events});
  await expect(bulk).toHaveText(JSON.stringify({keys,visible,count:keys.length}));
 };
 await expect(all).not.toBeChecked();
 await expect(all).toHaveJSProperty('indeterminate',false);
 await verify([99],[],[]);
 await row(2).check();
 await expect(all).toHaveJSProperty('indeterminate',true);
 await expect(row(1)).not.toBeChecked();await expect(row(3)).not.toBeChecked();
 await verify([99,2],[2],[[99,2]]);
 // From a mixed state, a native click selects all visible rows.
 await all.click();
 await expect(all).toBeChecked();
 await expect(all).toHaveJSProperty('indeterminate',false);
 for(const id of [1,2,3])await expect(row(id)).toBeChecked();
 await verify([99,2,1,3],[1,2,3],[[99,2],[99,2,1,3]]);
 await page.evaluate(()=>api.setRows([{id:99,value:'hidden before'},{id:4,value:'new page'}]));
 await expect(row(99)).toBeChecked();await expect(row(4)).not.toBeChecked();
 await expect(all).toHaveJSProperty('indeterminate',true);
 await verify([99,2,1,3],[99],[[99,2],[99,2,1,3]]);
 await all.click();
 await verify([99,2,1,3,4],[99,4],[[99,2],[99,2,1,3],[99,2,1,3,4]]);
 await all.uncheck();
 await expect(all).not.toBeChecked();await expect(all).toHaveJSProperty('indeterminate',false);
 await expect(row(99)).not.toBeChecked();await expect(row(4)).not.toBeChecked();
 await verify([2,1,3],[],[[99,2],[99,2,1,3],[99,2,1,3,4],[2,1,3]]);
});

test('Vue manual table sorting publishes proposals without reordering or committing rejected edits',async({page})=>{
 const header=page.getByRole('button',{name:'Value',exact:true}),column=page.getByRole('columnheader',{name:'Value',exact:true}),cells=page.locator('tbody tr td:last-child');
 const row=page.getByRole('checkbox',{name:'Выбрать строку 2',exact:true});
 await page.evaluate(()=>{api.setMode('manual');api.accept(false)});
 await header.click();await expect(column).not.toHaveAttribute('aria-sort');await expect(cells).toHaveText(initial);
 await row.click();await expect(row).not.toBeChecked();
 await expect.poll(()=>read(page)).toEqual({sort:null,selected:[99],sortEvents:[ascending],selectionEvents:[[99,2]]});
 await page.evaluate(()=>api.accept(true));
 await header.click();await expect(column).toHaveAttribute('aria-sort','ascending');
 await expect(cells).toHaveText(initial);
 await header.click();await expect(column).toHaveAttribute('aria-sort','descending');
 await expect(cells).toHaveText(initial);
 await row.click();await expect(row).toBeChecked();
 await expect.poll(()=>read(page)).toEqual({sort:descending,selected:[99,2],sortEvents:[ascending,ascending,descending],selectionEvents:[[99,2],[99,2]]});
 await page.evaluate(()=>api.setRows([{id:2,value:'item2'},{id:1,value:'item10'},{id:3,value:null}]));
 await expect(cells).toHaveText(sorted);
 await expect(row).toBeChecked();
 await expect.poll(()=>read(page)).toEqual({sort:descending,selected:[99,2],sortEvents:[ascending,ascending,descending],selectionEvents:[[99,2],[99,2]]});
});

for (const activation of ['Space', 'Enter', 'mouse']) {
 test(`Vue table honors a canceled ${activation} click before proposing sort`, async ({page}) => {
  const identifier = page.getByRole('button', {name:'Identifier', exact:true});
  const sortedHeader = page.locator('thead th[aria-sort]');
  const identifiers = page.locator('tbody tr td:nth-child(2)');
  const byIdentifier = {key:'id', direction:'ascending'};
  await page.evaluate(sort => {
   api.setRows([{id:2, value:'z'}, {id:3, value:'a'}, {id:1, value:'m'}]);
   api.setSort(sort);
   document.getElementById('app').addEventListener('click', event => {
    event.preventDefault();
    api.canceledClick = {trusted:event.isTrusted, canceled:event.defaultPrevented};
   }, {capture:true, once:true});
  }, ascending);
  await expect(sortedHeader).toHaveText('Value');
  await expect(identifiers).toHaveText(['3', '1', '2']);

  await identifier.focus();
  const activate = () => activation === 'mouse' ? identifier.click() : page.keyboard.press(activation);
  await activate();
  expect(await page.evaluate(() => api.canceledClick)).toEqual({trusted:true, canceled:true});
  expect(await read(page)).toEqual({sort:ascending, selected:[99], sortEvents:[], selectionEvents:[]});
  await expect(sortedHeader).toHaveText('Value');
  await expect(sortedHeader).toHaveAttribute('aria-sort', 'ascending');
  await expect(identifiers).toHaveText(['3', '1', '2']);
  await expect(identifier).toBeFocused();

  await activate();
  expect(await read(page)).toEqual({sort:byIdentifier, selected:[99], sortEvents:[byIdentifier], selectionEvents:[]});
  await expect(sortedHeader).toHaveText('Identifier');
  await expect(sortedHeader).toHaveAttribute('aria-sort', 'ascending');
  await expect(identifiers).toHaveText(['1', '2', '3']);
  await expect(identifier).toBeFocused();
 });
}

for (const state of ['partial', 'all']) {
 test(`Vue table keeps ${state} row selection during native form reset`, async ({page}) => {
  await page.goto('/tests/browser/table.html?reset');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const row = id => page.getByRole('checkbox', {name:'Выбрать строку '+id, exact:true});
  const all = page.getByRole('checkbox', {name:'Выбрать все видимые строки'});
  const notes = page.getByRole('textbox', {name:'Notes'});
  const reset = page.getByRole('button', {name:'Reset table form'});
  const keys = state === 'all' ? [99, 1, 2] : [99, 2];
  await page.evaluate(keys => {
   api.setRows([{id:1, value:'one'}, {id:2, value:'two'}]);
   api.setSelected(keys);
   document.getElementById('table-form').addEventListener('reset', event => {
    api.resets = [...(api.resets ?? []), event.isTrusted];
   });
  }, keys);
  const verify = async (selected, visible, events) => {
   await expect(row(1)).toHaveJSProperty('checked', visible.includes(1));
   await expect(row(2)).toHaveJSProperty('checked', visible.includes(2));
   await expect(all).toHaveJSProperty('checked', visible.length === 2);
   await expect(all).toHaveJSProperty('indeterminate', visible.length === 1);
   await expect(page.getByRole('status', {name:'Bulk selection'})).toHaveText(JSON.stringify({keys:selected, visible, count:selected.length}));
   expect(await read(page)).toEqual({sort:null, selected, sortEvents:[], selectionEvents:events});
  };
  const visible = keys.filter(key => key !== 99);
  await verify(keys, visible, []);
  await notes.fill('draft');
  await page.getByRole('button', {name:'Reset other form'}).click();
  await expect(notes).toHaveValue('draft');
  await verify(keys, visible, []);

  await page.evaluate(() => document.getElementById('table-form').addEventListener('reset', event => event.preventDefault(), {once:true}));
  await reset.click();
  await expect(notes).toHaveValue('draft');
  await verify(keys, visible, []);

  await reset.click();
  await expect(notes).toHaveValue('initial');
  // The standalone checkboxes reconcile after native reset dispatch.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await page.evaluate(() => api.resets)).toEqual([true, true]);
  await verify(keys, visible, []);

  await row(2).click();
  const next = keys.filter(key => key !== 2);
  await verify(next, visible.filter(key => key !== 2), [next]);
 });
}
