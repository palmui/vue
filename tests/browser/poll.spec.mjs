import {test,expect} from './coverage-fixture.mjs';
test('Vue poll preserves controlled voting and focuses exact results',async({page})=>{
  await page.goto('/tests/browser/poll.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const one=page.getByRole('button',{name:'One',exact:true});await one.focus();
  const read=()=>page.evaluate(()=>({selected:window.api.selected.value,events:window.api.events}));
  await page.evaluate(()=>window.api.pending.value=true);
  await expect(one).toHaveAttribute('aria-disabled','true');
  await expect(one).toBeFocused();
  expect(await one.evaluate(button=>button.disabled)).toBe(false);
  await expect(page.getByRole('status')).toBeVisible();
  await page.keyboard.press('Enter');
  await one.evaluate(button=>button.click());
  expect(await read()).toEqual({selected:null,events:[]});
  await page.evaluate(()=>window.api.pending.value=false);
  await expect(one).not.toHaveAttribute('aria-disabled');
  const disabled=page.getByRole('button',{name:'Three',exact:true});
  await expect(disabled).toBeDisabled();
  await disabled.evaluate(button=>button.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));
  expect(await read()).toEqual({selected:null,events:[]});
  await one.focus();await page.keyboard.press('Enter');
  const events=[['change','one'],['vote','one']];
  expect(await read()).toEqual({selected:null,events});await expect(one).toBeFocused();
  const original=await one.elementHandle();
  try{
   await page.evaluate(()=>window.api.selected.value='one');const results=page.getByRole('group',{name:'Results',exact:true});
   await expect(results).toBeFocused();await expect(results.locator('.palm-ui-poll__percent')).toHaveText(['34%','33%','33%']);
   await expect(results.locator('[data-selected]')).toHaveCount(1);
   await expect(results.locator('[data-selected] .palm-ui-poll__label')).toHaveText('One');
   await expect(results.locator('.palm-ui-poll__footer strong')).toHaveText('3');
   await expect(results.locator('button')).toHaveCount(0);
   expect(await original.evaluate(button=>button.isConnected)).toBe(false);
   expect(await read()).toEqual({selected:'one',events});
   await page.evaluate(()=>window.api.selected.value=null);
   await expect(one).toBeFocused();
   expect(await one.evaluate((button,retired)=>button!==retired,original)).toBe(true);
   const two=page.getByRole('button',{name:'Two',exact:true});await two.focus();await page.keyboard.press('Space');
   expect(await read()).toEqual({selected:null,events:[...events,['change','two'],['vote','two']]});
  }finally{await original.dispose();}
});
