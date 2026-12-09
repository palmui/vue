import {test,expect} from './coverage-fixture.mjs';
test('Vue table sorts and retains hidden-page keys through visible select-all',async({page})=>{
 await page.goto('/tests/browser/table.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const header=page.getByRole('button',{name:'Value'}),cells=page.locator('tbody tr td:last-child');
 await header.click();await expect(cells).toHaveText(['item2','item10','—']);
 await header.click();await expect(cells).toHaveText(['item10','item2','—']);
 await header.click();await expect.poll(()=>page.evaluate(()=>window.api.sort())).toBe(null);
 const all=page.getByRole('checkbox',{name:'Выбрать все видимые строки'});await all.check();
 await expect.poll(()=>page.evaluate(()=>window.api.selected())).toEqual([99,1,2,3]);
 await all.uncheck();await expect.poll(()=>page.evaluate(()=>window.api.selected())).toEqual([99]);
});
