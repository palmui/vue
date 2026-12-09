import {test,expect} from './coverage-fixture.mjs';
test('Vue poll preserves controlled voting and focuses exact results',async({page})=>{
  await page.goto('/tests/browser/poll.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const one=page.getByRole('button',{name:'One',exact:true});await one.focus();
  await page.evaluate(()=>window.api.pending.value=true);await expect(one).toHaveAttribute('aria-disabled','true');await page.keyboard.press('Enter');
  expect(await page.evaluate(()=>window.api.events)).toEqual([]);
  await page.evaluate(()=>window.api.pending.value=false);await expect(one).not.toHaveAttribute('aria-disabled','true');await page.keyboard.press('Enter');
  expect(await page.evaluate(()=>window.api.events)).toEqual([['change','one'],['vote','one']]);await expect(one).toBeFocused();
  await page.evaluate(()=>window.api.selected.value='one');const results=page.getByRole('group',{name:'Results',exact:true});
  await expect(results).toBeFocused();await expect(results.locator('.palm-ui-poll__percent')).toHaveText(['34%','33%','33%']);
});
