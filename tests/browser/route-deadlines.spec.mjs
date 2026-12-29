import { test, expect } from './coverage-fixture.mjs';

const update = (page, patch) => page.evaluate(patch => window.api.update(patch), patch);
const value = page => page.locator('[role=progressbar]').evaluateAll(nodes =>
  nodes.map(node => node.getAttribute('aria-valuenow')));

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-10T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-10-10T00:01:00Z'));
  await page.goto('/tests/browser/feedback-audit.html?progress');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

for (const [name, initial, patch, shown] of [
  ['first explicit value', {}, { value: 40 }, '40'],
  ['future finish delay', {}, { finishDelay: 300 }, '8'],
  ['updated explicit value', { value: 10 }, { value: 40 }, '40'],
  ['no change', {}, {}, '8'],
]) {
  test(`reveal at 100 ms survives ${name} at 90 ms`, async ({ page }) => {
    await update(page, { active: true, ...initial });
    await page.clock.runFor(90);
    await update(page, patch);
    await page.clock.runFor(9);
    expect(await value(page)).toEqual([]);
    await page.clock.runFor(1);
    expect(await value(page)).toEqual([shown]);
    await page.evaluate(() => window.api.destroy());
    await page.clock.runFor(1000);
    expect(await value(page)).toEqual([]);
  });
}

for (const [name, patch] of [['new reveal delay', { delay: 20 }], ['cleared value', { value: undefined }], ['no change', {}]]) {
  test(`hide at 250 ms survives ${name} at 190 ms`, async ({ page }) => {
    await update(page, { active: true, value: 30 });
    await page.clock.runFor(100);
    expect(await value(page)).toEqual(['30']);
    await update(page, { active: false });
    await page.clock.runFor(90);
    await update(page, patch);
    await page.clock.runFor(59);
    expect(await value(page)).toEqual(['100']);
    await page.clock.runFor(1);
    expect(await value(page)).toEqual([]);
  });
}

test('changing the current reveal delay replaces its timer and destroy cancels pending work', async ({ page }) => {
  await update(page, { active: true });
  await page.clock.runFor(25);
  await update(page, { delay: 40 });
  await page.clock.runFor(39);
  expect(await value(page)).toEqual([]);
  await page.clock.runFor(1);
  expect(await value(page)).toEqual(['8']);
  await update(page, { active: false });
  await page.clock.runFor(150);
  expect(await value(page)).toEqual([]);
  await update(page, { active: true });
  await page.evaluate(() => window.api.destroy());
  await page.clock.runFor(1000);
  expect(await value(page)).toEqual([]);
});

for (const during of [false, true]) {
  test(`changing finish delay ${during ? 'during' : 'before'} finish uses the updated duration`, async ({ page }) => {
    await update(page, { active: true, value: 60 });
    await page.clock.runFor(100);
    expect(await value(page)).toEqual(['60']);
    if (!during) await update(page, { finishDelay: 40 });
    await update(page, { active: false });
    if (during) {
      await page.clock.runFor(10);
      await update(page, { finishDelay: 40 });
    }
    await page.clock.runFor(39);
    expect(await value(page)).toEqual(['100']);
    await page.clock.runFor(1);
    expect(await value(page)).toEqual([]);
  });
}
