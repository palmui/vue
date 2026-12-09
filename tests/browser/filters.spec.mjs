import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/filters.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue filter calendar retains a partial range until the second date and commits ISO keys',async({page})=>{
 await page.getByRole('button',{name:'Add',exact:true}).click();
 await page.getByRole('button',{name:'Date',exact:true}).click();
 const popup=page.locator('.palm-ui-data-filters__popup');
 const days=popup.locator('.sdp-calendar__day:not([disabled]):not([aria-disabled="true"])');
 await expect(days.first()).toBeVisible();
 const start=days.nth(8),end=days.nth(12);
 await start.click();await expect(popup.getByRole('button',{name:'Done',exact:true})).toBeDisabled();
 expect(await page.evaluate(()=>window.api.model().rules)).toEqual([]);
 await end.click();await expect(popup.getByRole('button',{name:'Done',exact:true})).toBeEnabled();
 await popup.getByRole('button',{name:'Done',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.model().rules.length)).toBe(1);
 const rule=await page.evaluate(()=>window.api.model().rules[0]);
 expect(rule.operator).toBe('between');expect(rule.value).toHaveLength(2);expect(rule.value[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);expect(rule.value[0]<rule.value[1]).toBe(true);
 await expect(page.locator('.palm-ui-filter-calendar-host')).toHaveCount(0);
});
test('apply mode keeps reset changes in draft until explicit confirmation',async({page})=>{
 const model={combinator:'and',rules:[{kind:'rule',id:'published',field:'status',operator:'eq',value:'published'}]};
 await page.evaluate(model=>{window.api.setMode('apply');window.api.setModel(model)},model);
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 await page.getByRole('button',{name:'Clear',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.model().rules.length)).toBe(1);
 await page.locator('.palm-ui-data-filters__popup').getByRole('button',{name:'Apply',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.model().rules.length)).toBe(0);
});

test('controlled rejection reconciles the transaction before another edit',async({page})=>{
 const model={combinator:'and',rules:[{kind:'rule',id:'published',field:'status',operator:'eq',value:'published'}]};
 await page.evaluate(model=>{window.api.setModel(model);window.api.setAccept(false)},model);
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 await page.getByRole('button',{name:'Clear',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.events.length)).toBe(1);
 expect(await page.evaluate(()=>window.api.model())).toEqual(model);
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 await page.getByRole('button',{name:'Add',exact:true}).click();
 await page.getByRole('button',{name:'Title',exact:true}).click();
 await page.getByRole('textbox',{name:'Value'}).fill('example');
 await page.evaluate(()=>window.api.setAccept(true));
 await page.getByRole('button',{name:'Done',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.model().rules.length)).toBe(2);
 expect(await page.evaluate(()=>window.api.model().rules[0].id)).toBe('published');
});
