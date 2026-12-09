import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/selection.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('native inputs preserve form data, accessibility and accepted/rejected controlled edits', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Checkbox' });
  const toggle = page.getByRole('switch', { name: 'Switch' });
  const a = page.getByRole('radio', { name: 'A', exact: true });
  const b = page.getByRole('radio', { name: 'B', exact: true });
  await expect(toggle).toHaveAttribute('id', 'switch-input');
  await expect(toggle).toHaveAttribute('aria-describedby', 'hint');
  await expect(page.locator('.switch-wrapper')).toHaveClass(/palm-ui-switch/);
  await expect(a).toBeChecked();
  await page.evaluate(() => window.api.accept(false));
  await box.click(); await toggle.click(); await b.click();
  await expect(box).not.toBeChecked();
  await expect(toggle).not.toBeChecked();
  await expect(a).toBeChecked();
  await expect(b).not.toBeChecked();
  expect(await page.evaluate(() => window.api.form('form-a'))).toEqual({ radio: 'a' });
  await page.evaluate(() => window.api.accept(true));
  await box.click(); await toggle.click(); await b.click();
  await expect(box).toBeChecked();
  await expect(toggle).toBeChecked();
  await expect(b).toBeChecked();
  expect(await page.evaluate(() => window.api.form('form-a'))).toEqual({ checkbox: 'yes', switch: 'on', radio: 'b' });
});

test('native form reset follows changed external owner and respects canceled and rejected resets', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Checkbox' });
  const toggle = page.getByRole('switch', { name: 'Switch' });
  const a = page.getByRole('radio', { name: 'A', exact: true });
  const b = page.getByRole('radio', { name: 'B', exact: true });
  await box.click(); await toggle.click(); await b.click();
  await page.evaluate(() => window.api.cancelReset(true));
  await page.getByRole('button', { name: 'Reset A' }).click();
  await expect(box).toBeChecked(); await expect(toggle).toBeChecked(); await expect(b).toBeChecked();
  await page.evaluate(() => window.api.cancelReset(false));
  await page.evaluate(() => window.api.accept(false));
  await page.getByRole('button', { name: 'Reset A' }).click();
  await expect(box).toBeChecked(); await expect(toggle).toBeChecked(); await expect(b).toBeChecked();
  expect(await page.evaluate(() => window.api.values())).toEqual({ checkbox: true, switch: true, radio: 'b' });
  await page.evaluate(async () => { window.api.accept(true); await window.api.owner('form-b'); });
  await page.getByRole('button', { name: 'Reset A' }).click();
  await expect(box).toBeChecked(); await expect(b).toBeChecked();
  await page.getByRole('button', { name: 'Reset B' }).click();
  await expect(box).not.toBeChecked(); await expect(toggle).not.toBeChecked(); await expect(a).toBeChecked();
  expect(await page.evaluate(() => window.api.values())).toEqual({ checkbox: false, switch: false, radio: 'a' });
  expect(await page.evaluate(() => window.api.form('form-b'))).toEqual({ radio: 'a' });
});

test('both checkbox variants preserve native mixed state and accessibility style overrides', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Checkbox' });
  await page.evaluate(() => window.api.mixed(true));
  await expect(box).toHaveJSProperty('indeterminate', true);
  await page.evaluate(() => window.api.accept(false));
  await box.click();
  await expect(box).toHaveJSProperty('indeterminate', true);
  await expect(box).not.toBeChecked();
  await page.evaluate(() => window.api.variant('bounce'));
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  const cover = page.locator('.palm-ui-checkbox__cover');
  await expect(cover).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('.palm-ui-checkbox__mixed')).toHaveCSS('opacity', '1');
  await page.evaluate(() => window.api.mixed(false));
  await expect(box).toHaveJSProperty('indeterminate', false);
  await page.evaluate(() => window.api.accept(true));
  await box.click();
  await expect(box).toBeChecked();
  await expect(page.locator('.palm-ui-checkbox__tick')).toHaveCSS('animation-name', 'none');
});
