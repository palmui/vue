import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/primitives.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('avatar transitions from initials to an image and back after failure', async ({ page }) => {
  const avatar = page.getByRole('img', { name: 'Anna Example', exact: true });
  await expect(avatar).toContainText('AE');
  await page.route('**/success.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="red"/></svg>' }));
  await page.route('**/missing.svg', route => route.fulfill({ status: 404, body: '' }));
  await page.evaluate(() => window.api.avatar({ name: 'Anna Example', src: '/success.svg' }));
  await expect(avatar.locator('img')).toHaveAttribute('data-loaded', 'true');
  await expect(avatar.locator('.palm-ui-avatar__fallback')).toHaveCount(0);
  await page.evaluate(() => window.api.avatar({ name: 'Anna Example', src: '/missing.svg' }));
  await expect(avatar).toContainText('AE');
  await expect(avatar.locator('img')).toHaveCount(0);
  await page.evaluate(() => window.api.avatar({ name: 'Anna Example', src: '/success.svg' }));
  await expect(avatar.locator('img')).toHaveAttribute('data-loaded', 'true');
});

test('progress updates accessible values and shared styles without local CSS', async ({ page }) => {
  const progress = page.getByRole('progressbar', { name: 'Work' });
  await expect(progress).toHaveAttribute('aria-valuenow', '25');
  await expect(progress).toContainText('25%');
  expect(await progress.evaluate(el => getComputedStyle(el).display)).toBe('flex');
  await page.evaluate(() => window.api.progress({ label: 'Work', value: null, max: 0, showValue: true }));
  await expect(progress).not.toHaveAttribute('aria-valuenow');
  await expect(progress).toHaveAttribute('aria-valuemax', '100');
  await expect(progress).toHaveAttribute('data-indeterminate', 'true');
  await expect(progress.locator('.palm-ui-progress__value')).toHaveCount(0);
});

test('spinner does not reveal after canceled delay and disappears when inactive', async ({ page }) => {
  const spinner = page.getByRole('status', { name: 'Loading' });
  await page.clock.install();
  await page.evaluate(() => window.api.spinner({ active: true, delay: 500, label: 'Loading' }));
  await page.clock.runFor(250);
  await expect(spinner).toHaveCount(0);
  await page.evaluate(() => window.api.spinner({ active: false, delay: 500, label: 'Loading' }));
  await page.clock.runFor(1000);
  await expect(spinner).toHaveCount(0);
  await page.evaluate(() => window.api.spinner({ active: true, delay: 500, label: 'Loading' }));
  await page.clock.runFor(500);
  await expect(spinner).toBeVisible();
  await page.evaluate(() => window.api.spinner({ active: false, label: 'Loading' }));
  await expect(spinner).toHaveCount(0);
  await page.evaluate(() => window.api.spinner({ active: true, delay: 500, label: 'Loading' }));
  await page.evaluate(() => window.api.destroy());
  await page.clock.runFor(1000);
  await expect(spinner).toHaveCount(0);
});

test('cosmetic spinner changes do not reset the shared activation delay',async({page})=>{
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  const spinner=page.getByRole('status',{name:'Loading'})
  await page.evaluate(()=>window.api.spinner({active:true,delay:100,label:'Loading',variant:'ring'}))
  await page.clock.runFor(60);await expect(spinner).toHaveCount(0)
  await page.evaluate(()=>window.api.spinner({active:true,delay:100,label:'Loading',variant:'spokes',speed:2}))
  await page.clock.runFor(40);await expect(spinner).toBeVisible()
  await expect(spinner.locator('.palm-ui-spinner__part')).toHaveCount(8)
  await expect(spinner).toHaveAttribute('style',/--palm-ui-spinner-duration: 0.5s/)
})
