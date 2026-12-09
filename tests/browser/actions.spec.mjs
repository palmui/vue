import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/actions.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('native button click and submit are preserved; aria-disabled blocks keyboard and dispatched activation', async ({ page }) => {
  const button = page.locator('form button');
  await button.click();
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 1, submits: 1, parentClicks: 1 });
  await page.evaluate(() => window.api.update({ ariaDisabled: 'true' }));
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).not.toHaveAttribute('disabled');
  await expect(button).toHaveText('+Unavailable');
  await page.evaluate(() => window.api.focus());
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  // Playwright's locator.click rejects aria-disabled controls before sending
  // input. Send a genuine pointer click to the visible button instead.
  const rect = await button.boundingBox();
  expect(rect?.width).toBeGreaterThan(0);
  expect(rect?.height).toBeGreaterThan(0);
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await expect(button).toBeFocused();
  // Keep the programmatic activation contract separate from native input.
  const canceled = await button.evaluate(element => !element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  expect(canceled).toBe(true);
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 1, submits: 1, parentClicks: 1 });
  await page.evaluate(() => window.api.update({ ariaDisabled: false }));
  await expect(button).not.toHaveAttribute('aria-disabled');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 2, submits: 2, parentClicks: 2 });
  await button.click();
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 3, submits: 3, parentClicks: 3 });
  await page.evaluate(() => window.api.blur());
  await expect(button).not.toBeFocused();
});

test('loading suppresses activation and restores the native submit contract when completed', async ({ page }) => {
  const button = page.locator('form button');
  await expect(button).toBeEnabled();
  await expect(button).toHaveText('+Save');
  await page.evaluate(() => window.api.update({ loading: true }));
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await expect(button.locator('.palm-ui-button__content')).toContainText('Working');
  const loader = button.locator('.palm-ui-button__loader');
  await expect(loader).toBeVisible();
  expect(await loader.evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await button.dispatchEvent('click', { bubbles: true, cancelable: true });
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 0, submits: 0, parentClicks: 0 });
  // Clearing loading must recover the public slot state and activation,
  // not merely remove the spinner while leaving an inert submit button.
  await page.evaluate(() => window.api.update({ loading: false }));
  await expect(button).toBeEnabled();
  await expect(button).not.toHaveAttribute('aria-busy');
  await expect(button).toHaveText('+Save');
  await expect(loader).toHaveCount(0);
  await button.click();
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 1, submits: 1, parentClicks: 1 });
});

test('icon button shares the activation guard and breadcrumb follows native keyboard order', async ({ page }) => {
  const icon = page.getByRole('button', { name: 'Close' });
  await page.evaluate(() => window.api.iconDisabled(true));
  await expect(icon).toHaveAttribute('aria-disabled', 'true');
  await icon.focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 0, submits: 0, parentClicks: 0 });
  await page.evaluate(() => window.api.iconDisabled(false));
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.api.counts())).toEqual({ clicks: 1, submits: 0, parentClicks: 0 });
  await page.keyboard.press('Tab');
  const nav = page.getByRole('navigation', { name: 'Location' });
  await expect(nav.getByRole('link', { name: 'Home' })).toBeFocused();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Current');
  await expect(nav.locator('.palm-ui-breadcrumb-separator')).toHaveAttribute('aria-hidden', 'true');
});

test('opt-in effect CSS is present and keyboard focus applies state without reduced-motion animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = page.locator('form button');
  await page.evaluate(() => window.api.focus());
  await expect(button).toHaveAttribute('data-effect', 'underline-from-center');
  const label = button.locator('.palm-ui-button__label');
  await expect(label).toBeVisible();
  expect(await label.evaluate(el => getComputedStyle(el, '::after').transitionDuration)).toBe('0s');
  expect(await button.evaluate(el => getComputedStyle(el).getPropertyValue('--palm-ui-effect-progress').trim())).toBe('1');
});
