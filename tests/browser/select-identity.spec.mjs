import {test,expect} from '@playwright/test';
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
 await expect.poll(()=>list.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeGreaterThan(1000);
 await list.evaluate(el=>{el.scrollTop=el.scrollHeight;el.dispatchEvent(new Event('scroll'))});
 await expect(first).toHaveCount(0);
 await expect(trigger).not.toHaveAttribute('aria-activedescendant');
 await expect(search).not.toHaveAttribute('aria-activedescendant');
 await search.fill('Row 00');
 await expect(list.getByRole('option')).toHaveCount(10);
 await expect(first).toHaveAttribute('aria-setsize','10');
 await search.press('ArrowDown');
 await expect(search).toHaveAttribute('aria-activedescendant',await first.getAttribute('id'));
 await search.press('Escape');
 await expect(trigger).not.toHaveAttribute('aria-activedescendant');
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
 const before=await list.evaluate(el=>({top:el.scrollTop,first:Number(el.querySelector('[data-option-index]').dataset.optionIndex)}));
 await page.evaluate(()=>window.api.refreshVirtual());
 await expect(first).toHaveText('Updated '+String(before.first).padStart(3,'0'));
 await expect.poll(()=>list.evaluate(el=>({top:el.scrollTop,first:Number(el.querySelector('[data-option-index]').dataset.optionIndex)}))).toEqual(before);
 await search.fill('Updated 000');
 await expect(list.getByRole('option')).toHaveCount(1);
 await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBe(0);
 await search.press('ArrowDown');await search.press('Enter');
 await expect(trigger).toContainText('Updated 000');
});
