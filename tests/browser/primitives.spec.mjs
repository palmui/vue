import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/primitives.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('avatar preserves initials during loading and recovers from a failed image without adopting retired events', async ({ page }) => {
  const avatar = page.getByRole('img', { name: 'Anna Example', exact: true });
  const image = avatar.locator('img');
  const fallback = avatar.locator('.palm-ui-avatar__fallback');
  const svg = (width, height) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '"><rect width="' + width + '" height="' + height + '" fill="red"/></svg>';
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let started;
  const requested = new Promise(resolve => { started = resolve; });
  await page.route('**/success.svg', async route => {
    started();
    await gate;
    await route.fulfill({ contentType: 'image/svg+xml', body: svg(32, 32) });
  });
  await page.route('**/missing.svg', route => route.fulfill({ status: 404, body: '' }));
  await page.route('**/replacement.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: svg(48, 24) }));
  const setSource = src => page.evaluate(src => window.api.avatar({ name: 'Anna Example', src }), src);
  const decoded = () => image.evaluate(async el => {
    await el.decode();
    return { width: el.naturalWidth, height: el.naturalHeight, pathname: new URL(el.currentSrc).pathname, complete: el.complete };
  });
  await expect(fallback).toHaveText('AE');
  await expect(image).toHaveCount(0);
  try {
    await setSource('/success.svg');
    await requested;
    await expect(fallback).toHaveText('AE');
    await expect(image).toHaveCount(1);
    expect(await image.evaluate(el => el.naturalWidth)).toBe(0);
  } finally { release(); }
  await expect.poll(decoded).toEqual({ width: 32, height: 32, pathname: '/success.svg', complete: true });
  await expect(image).toBeVisible();
  await expect(fallback).toHaveCount(0);
  const retired = await image.elementHandle();
  try {
    const failed = page.waitForResponse(response => new URL(response.url()).pathname === '/missing.svg');
    await setSource('/missing.svg');
    expect((await failed).status()).toBe(404);
    await expect(fallback).toHaveText('AE');
    await expect(image).toHaveCount(0);
    expect(await retired.evaluate(el => el.isConnected)).toBe(false);
    await setSource('/replacement.svg');
    await expect.poll(decoded).toEqual({ width: 48, height: 24, pathname: '/replacement.svg', complete: true });
    await expect(image).toBeVisible();
    await expect(fallback).toHaveCount(0);
    await retired.evaluate(el => el.dispatchEvent(new Event('error')));
    await expect(fallback).toHaveCount(0);
    expect(await decoded()).toEqual({ width: 48, height: 24, pathname: '/replacement.svg', complete: true });
    await setSource('');
    await expect(fallback).toHaveText('AE');
    await expect(image).toHaveCount(0);
  } finally { await retired.dispose(); }
});

test('progress keeps accessible values and rendered fill and buffer in sync', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const progress = page.getByRole('progressbar', { name: 'Work' });
  const ratios = () => progress.evaluate(el => {
    const track = el.querySelector('.palm-ui-progress__track');
    const fill = el.querySelector('.palm-ui-progress__fill');
    const buffer = el.querySelector('.palm-ui-progress__buffer');
    const width = track?.getBoundingClientRect().width;
    if (!width || !fill) return null;
    return {
      fill: Math.round(fill.getBoundingClientRect().width / width * 1000) / 1000,
      buffer: buffer ? Math.round(buffer.getBoundingClientRect().width / width * 1000) / 1000 : null,
    };
  });
  async function check(value, max, percent, fill, buffer) {
    await expect(progress).toHaveAttribute('aria-valuemin', '0');
    await expect(progress).toHaveAttribute('aria-valuemax', String(max));
    await expect(progress).toHaveAttribute('aria-valuenow', String(value));
    await expect(progress.locator('.palm-ui-progress__value')).toHaveText(percent);
    await expect.poll(ratios).toEqual({ fill, buffer });
  }
  await check(25, 100, '25%', 0.25, null);
  const update = props => page.evaluate(props => window.api.progress({ label: 'Work', showValue: true, ...props }), props);
  await update({ value: 50, max: 200, buffer: 120 });
  await check(50, 200, '25%', 0.25, 0.6);
  await update({ value: 150, max: 200, buffer: 40 });
  await check(150, 200, '75%', 0.75, 0.75);
  await update({ value: -10, max: 200 });
  await check(0, 200, '0%', 0, null);
  await update({ value: 250, max: 200, buffer: 300 });
  await check(200, 200, '100%', 1, 1);
  await update({ value: null, max: 0 });
  await expect(progress).not.toHaveAttribute('aria-valuenow');
  await expect(progress).toHaveAttribute('aria-valuemax', '100');
  await expect(progress.locator('.palm-ui-progress__value')).toHaveCount(0);
  await expect.poll(ratios).toEqual({ fill: 0.35, buffer: null });
  expect(await progress.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await update({ value: 40, max: 100 });
  await check(40, 100, '40%', 0.4, null);
});

test('progress renders the current value when switching between segmented and ring variants', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const progress = page.getByRole('progressbar', { name: 'Work' });
  const update = props => page.evaluate(props => window.api.progress({ label: 'Work', showValue: true, ...props }), props);
  const segments = progress.locator('.palm-ui-progress__segment');
  await update({ variant: 'segmented', segments: 8, value: 50, max: 200 });
  await expect(progress).toHaveAttribute('aria-valuenow', '50');
  await expect(segments).toHaveCount(8);
  const colors = await segments.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor));
  expect(colors[0]).not.toBe(colors[7]);
  expect(colors).toEqual([colors[0], colors[0], ...Array(6).fill(colors[7])]);
  await update({ variant: 'ring', value: 150, max: 200 });
  await expect(segments).toHaveCount(0);
  const ring = progress.locator('.palm-ui-progress__ring-fill');
  await expect(ring).toBeVisible();
  await expect(progress).toHaveAttribute('aria-valuenow', '150');
  await expect(progress.locator('.palm-ui-progress__value')).toHaveText('75%');
  await expect.poll(() => ring.evaluate(el => getComputedStyle(el).strokeDasharray.split(/[,\s]+/).filter(Boolean).map(parseFloat))).toEqual([75, 100]);
  await update({ variant: 'ring', value: 0, max: 200 });
  await expect(ring).toHaveCSS('opacity', '0');
  await expect(progress.locator('.palm-ui-progress__value')).toHaveText('0%');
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
  await page.clock.runFor(39);await expect(spinner).toHaveCount(0)
  await page.clock.runFor(1);await expect(spinner).toBeVisible()
  await page.emulateMedia({reducedMotion:'no-preference'})
  const parts=spinner.locator('.palm-ui-spinner__part')
  await expect(parts).toHaveCount(8)
  await expect.poll(()=>parts.evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).animationDuration))).toEqual(Array(8).fill('0.5s'))
  await expect.poll(()=>spinner.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(8)
  await page.emulateMedia({reducedMotion:'reduce'})
  await expect.poll(()=>spinner.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0)
  await expect(spinner).toBeVisible()
  await page.evaluate(()=>window.api.spinner({active:false,label:'Loading'}))
  await expect(spinner).toHaveCount(0)
})
