import {test,expect} from './coverage-fixture.mjs';
test('Vue SwapPanel preserves keyed field values and focus after external reorder',async({page})=>{
  await page.goto('/tests/browser/swap.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const first=page.getByRole('textbox',{name:'First'}),second=page.getByRole('textbox',{name:'Second'}),button=page.getByRole('button',{name:'Swap'});
  const order=()=>page.getByRole('textbox').evaluateAll(fields=>fields.map(field=>field.labels[0].textContent.trim()));
  const geometry=()=>page.evaluate(()=>{
    const fields=[...document.querySelectorAll('#app input')];
    const byName=Object.fromEntries(fields.map(field=>[field.labels[0].textContent.trim(),field.getBoundingClientRect()]));
    return byName.First.bottom<=byName.Second.top?'first':byName.Second.bottom<=byName.First.top?'second':'overlap';
  });
  await expect.poll(order).toEqual(['First','Second']);
  await expect.poll(geometry).toBe('first');
  await first.fill('123');await second.fill('234');await second.focus();
  const originalFirst=await first.elementHandle(),originalSecond=await second.elementHandle();
  try{
    await page.evaluate(()=>window.api.swapped.value=true);
    await expect.poll(order).toEqual(['Second','First']);
    await expect.poll(geometry).toBe('second');
    await expect(second).toBeFocused();await expect(second).toHaveValue('234');await expect(first).toHaveValue('123');
    expect(await first.evaluate((node,initial)=>node===initial,originalFirst)).toBe(true);
    expect(await second.evaluate((node,initial)=>node===initial,originalSecond)).toBe(true);
    expect(await page.evaluate(()=>window.api.events)).toEqual([]);
    await expect(button).toHaveAttribute('aria-pressed','true');await button.focus();await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed','false');await expect(button).toBeFocused();
    await expect.poll(order).toEqual(['First','Second']);
    await expect.poll(geometry).toBe('first');
    await expect(first).toHaveValue('123');await expect(second).toHaveValue('234');
    expect(await first.evaluate((node,initial)=>node===initial,originalFirst)).toBe(true);
    expect(await second.evaluate((node,initial)=>node===initial,originalSecond)).toBe(true);
    expect(await page.evaluate(()=>({swapped:window.api.swapped.value,events:window.api.events}))).toEqual({swapped:false,events:[false]});
  }finally{await originalFirst.dispose();await originalSecond.dispose();}
});
