import { test, expect } from './coverage-fixture.mjs';

test('CurrencyInput exposes its effective step bounds as precision and sign constraints change', async ({page}) => {
 await page.goto('/tests/browser/currency-step-bounds.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
 const amount = page.getByRole('spinbutton', {name:'Amount'});
 const decrease = page.getByRole('button', {name:'Decrease'});
 const increase = page.getByRole('button', {name:'Increase'});
 const read = () => page.evaluate(() => currency.read());
 const configure = options => page.evaluate(options => currency.configure(options), options);
 const expectBounds = async (min, max) => {
  await expect(amount).toHaveAttribute('aria-valuemin', min);
  await expect(amount).toHaveAttribute('aria-valuemax', max);
 };

 await expectBounds('0.01', '0.01');
 await expect(decrease).toBeDisabled();
 await expect(increase).toBeDisabled();
 await amount.focus();
 await page.keyboard.press('ArrowUp');
 await page.keyboard.press('ArrowDown');
 expect(await read()).toEqual({model:0.01, changes:[], submissions:[]});
 await page.getByRole('button', {name:'Submit'}).click();
 expect((await read()).submissions).toEqual(['0.01']);

 await configure({min:-0.019, max:0.039, allowNegative:false});
 await expectBounds('0', '0.03');
 await expect(increase).toBeEnabled();
 await amount.focus();
 await page.keyboard.press('End');
 await expect(amount).toHaveAttribute('aria-valuenow', '0.03');
 await page.keyboard.press('Home');
 await expect(amount).toHaveAttribute('aria-valuenow', '0');
 expect((await read()).changes).toEqual([0.03, 0]);
 await page.getByRole('button', {name:'Submit'}).click();
 expect((await read()).submissions).toEqual(['0.01', '0']);

 await configure({min:0.001, max:0.009});
 await expect(amount).not.toHaveAttribute('aria-valuemin');
 await expect(amount).not.toHaveAttribute('aria-valuemax');
 await expect(decrease).toBeDisabled();
 await expect(increase).toBeDisabled();
 expect(await amount.evaluate(input => input.checkValidity())).toBe(false);

 await configure({min:0.001, max:0.009, precision:3});
 await expectBounds('0.001', '0.009');
 await amount.focus();
 await page.keyboard.press('Home');
 await expect(amount).toHaveAttribute('aria-valuenow', '0.001');
 expect(await amount.evaluate(input => input.checkValidity())).toBe(true);
 await page.getByRole('button', {name:'Submit'}).click();
 expect((await read()).submissions).toEqual(['0.01', '0', '0.001']);

 await configure({min:0.001, max:0.009, precision:3, steppers:'none'});
 const textbox = page.getByRole('textbox', {name:'Amount'});
 await expect(textbox).not.toHaveAttribute('aria-valuemin');
 await expect(textbox).not.toHaveAttribute('aria-valuemax');
});
