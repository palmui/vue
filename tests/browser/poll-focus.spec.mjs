import { test, expect } from './coverage-fixture.mjs';

async function mount(page, tree, controlled) {
  await page.goto('/tests/browser/feedback-audit.html?tree=' + tree + (controlled ? '&controlled' : ''));
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Tab');
  expect(await state(page)).toEqual({ focused: 'one', results: false, events: [] });
}

const vote = [['change', 'one'], ['vote', 'one']];
const state = page => page.evaluate(() => {
  const { host, events } = window.api;
  const active = host.getRootNode().activeElement;
  const result = host.querySelector('[role=group][aria-label=Results]');
  const focused = result && active === result ? 'results' :
    active && active === host.querySelector('button') ? 'one' : null;
  return { focused, results: !!result, events };
});

for (const tree of ['document', 'open', 'closed']) {
  for (const controlled of [false, true]) {
    for (const key of ['Enter', 'Space']) {
      test(`poll ${tree}, ${key}, controlled ${controlled} transfers focus once the vote is adopted`, async ({ page }) => {
        await mount(page, tree, controlled);
        await page.keyboard.press(key);
        if (controlled) {
          expect(await state(page)).toEqual({ focused: 'one', results: false, events: vote });
          await page.evaluate(() => window.api.update({ modelValue: 'one' }));
        }
        expect(await state(page)).toEqual({ focused: 'results', results: true, events: vote });
        await page.evaluate(() => window.api.update({ modelValue: null }));
        expect(await state(page)).toEqual({ focused: 'one', results: false, events: vote });
      });
    }
  }
  test(`poll ${tree} leaves newer focus alone on delayed acceptance`, async ({ page }) => {
    await mount(page, tree, true);
    await page.keyboard.press('Enter');
    await page.locator('#outside').focus();
    await page.evaluate(() => window.api.update({ modelValue: 'one' }));
    expect(await state(page)).toEqual({ focused: null, results: true, events: vote });
    await expect(page.locator('#outside')).toBeFocused();
  });
}
