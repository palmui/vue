import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/color-picker.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('Vue commits full precision HEX after typing, switching format and applying', async ({ page }) => {
  const trigger = page.locator('.palm-ui-color-picker__trigger');
  await trigger.click();
  const field = page.locator('.oe-color-hex');
  await field.fill('#12478802');
  await page.locator('.oe-color-format').click();
  await expect(page.locator('.oe-color-format')).toHaveText('RGB');
  expect(await page.evaluate(() => window.api.events)).toEqual([]);
  await page.locator('.oe-color-btn--apply').click();
  expect(await page.evaluate(() => [window.api.props.modelValue, window.api.events]))
    .toEqual(['#12478802', ['#12478802']]);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(field).toHaveValue('#12478802');
  await field.fill('#ff000001');
  await field.press('Enter');
  expect(await page.evaluate(() => [window.api.props.modelValue, window.api.events]))
    .toEqual(['#ff000001', ['#12478802', '#ff000001']]);
});

for (const mode of ['ordinary', 'forced']) {
  for (const color of ['#ff0000', '#0000ff']) {
    test(`${mode} keyboard opacity edit applies the visible ${color} alpha byte`, async ({ page, browserName }) => {
      test.skip(mode === 'forced' && browserName !== 'chromium', 'Chromium forced-colors emulation');
      if (mode === 'forced') await page.emulateMedia({ forcedColors: 'active' });
      await page.evaluate(value => window.api.props.modelValue = value, color + '80');
      const trigger = page.locator('.palm-ui-color-picker__trigger');
      await page.keyboard.press('Tab');
      await expect(trigger).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('.oe-color-sv')).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      const opacity = page.locator('.oe-color-alpha');
      await expect(opacity).toBeFocused();
      await expect(opacity).toHaveAttribute('aria-valuenow', '50');
      await page.keyboard.press('ArrowRight');
      await expect(opacity).toHaveAttribute('aria-valuenow', '51');
      await expect(page.locator('.oe-color-hex')).toHaveValue(color + '83');
      expect(await page.evaluate(() => window.api.events)).toEqual([]);
      await page.locator('.oe-color-btn--apply').click();
      expect(await page.evaluate(() => [window.api.props.modelValue, window.api.events]))
        .toEqual([color + '83', [color + '83']]);
      await expect(trigger).toBeFocused();
    });
  }
}

test('slider describes both dimensions in the live locale after edits and resets', async ({ page }) => {
  const update = options => page.evaluate(options => Object.assign(window.api.props, options), options);
  await update({ locale: 'ru' });
  await page.locator('.palm-ui-color-picker__trigger').click();
  const sv = page.locator('.oe-color-sv');
  const description = async (label, text) => {
    await expect(sv).toHaveAccessibleName(label);
    expect(await sv.getAttribute('aria-valuetext')).toBe(text);
  };
  await description('Насыщенность и яркость', 'Насыщенность 100%, яркость 100%');
  await sv.press('ArrowLeft');
  await sv.press('Shift+ArrowDown');
  await description('Насыщенность и яркость', 'Насыщенность 99%, яркость 90%');
  await update({ locale: 'en' });
  await description('Saturation and brightness', 'Saturation 99%, brightness 90%');
  await sv.press('ArrowDown');
  await description('Saturation and brightness', 'Saturation 99%, brightness 89%');
  await update({ locale: 'ru' });
  await description('Насыщенность и яркость', 'Насыщенность 99%, яркость 89%');
  await page.locator('.oe-color-hex').fill('#808080');
  await page.locator('.oe-color-format').click();
  await description('Насыщенность и яркость', 'Насыщенность 0%, яркость 50%');
  await update({ modelValue: '#008000' });
  await description('Насыщенность и яркость', 'Насыщенность 100%, яркость 50%');
  expect(await page.evaluate(() => window.api.events)).toEqual([]);
});
