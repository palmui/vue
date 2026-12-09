import {test,expect} from './coverage-fixture.mjs';
test('Vue SwapPanel preserves keyed field values and focus after external reorder',async({page})=>{
  await page.goto('/tests/browser/swap.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const second=page.getByRole('textbox',{name:'Second'}),button=page.getByRole('button',{name:'Swap'});
  await second.fill('234');await second.focus();await second.evaluate(node=>node.dataset.identity='stable');
  await page.evaluate(()=>window.api.swapped.value=true);
  await expect(second).toBeFocused();await expect(second).toHaveValue('234');await expect(second).toHaveAttribute('data-identity','stable');
  await expect(button).toHaveAttribute('aria-pressed','true');await button.focus();await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed','false');await expect(button).toBeFocused();
  expect(await page.evaluate(()=>window.api.events)).toEqual([false]);
});
