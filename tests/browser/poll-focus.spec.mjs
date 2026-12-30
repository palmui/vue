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

for (const mutation of ['disable', 'remove', 'reorder', 'handoff', 'pending']) {
  test(`Poll preserves keyboard navigation across option updates: ${mutation}`, async ({ page }) => {
    await mount(page, 'document', true);
    const [a, b, c] = ['Alpha', 'Beta', 'Gamma'].map(label => ({ id: label, label, votes: 0 }));
    const button = name => page.getByRole('button', { name, exact: true });
    await page.evaluate(options => window.api.update({ options }), [a, b, c]);
    await button('Alpha').focus();
    await page.keyboard.press('Tab');
    await expect(button('Beta')).toBeFocused();
    const patch = {
      disable: { options: [a, { ...b, disabled: true }, c] },
      remove: { options: [a, c] },
      reorder: { options: [c, b, a] },
      handoff: { options: [a, c] },
      pending: { pending: true },
    }[mutation];
    await page.evaluate(async ({ patch, mutation }) => {
      const updated = window.api.update(patch);
      if (mutation === 'handoff') document.querySelector('#outside').focus();
      await updated;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, { patch, mutation });
    const [focused, next] = {
      disable: ['Alpha', 'Gamma'], remove: ['Alpha', 'Gamma'], reorder: ['Beta', 'Alpha'],
      handoff: ['Outside'], pending: ['Beta', 'Gamma'],
    }[mutation];
    await expect(button(focused)).toBeFocused();
    if (next) {
      await page.keyboard.press('Tab');
      await expect(button(next)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(button(focused)).toBeFocused();
    }
    expect(await page.evaluate(() => window.api.events)).toEqual([]);
  });
}
