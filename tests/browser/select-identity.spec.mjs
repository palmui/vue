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
