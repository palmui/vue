import { test, expect } from './coverage-fixture.mjs';
import { activate } from './activation.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const events = page => page.evaluate(() => window.api.events);
const update = (page, patch) => page.evaluate(patch => window.api.update(patch), patch);
const epsilon = { id: 'E', title: 'Epsilon', details: 'Details Epsilon' };

async function reachFooter(page, width) {
  await page.setViewportSize({ width, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tests/browser/timeline-focus.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#before').focus();
  for (const name of ['Alpha', 'Beta', 'Gamma', 'Delta', 'More']) {
    await page.keyboard.press('Tab');
    await expect(button(page, name)).toBeFocused();
  }
}

async function request(page) {
  await page.keyboard.press('Enter');
  const status = page.getByRole('status');
  await expect(status).toHaveText('Loading');
  await expect(page.locator('.palm-ui-timeline')).toHaveAttribute('aria-busy', 'true');
  await expect(button(page, 'More')).toBeDisabled();
  await expect(status).toBeFocused();
  await page.keyboard.press('Space');
  expect(await events(page)).toEqual(['request']);
}

for (const width of [320, 840]) {
  for (const [action, target, previous, next] of [
    ['append', 'Epsilon', 'Delta', 'More'],
    ['terminal', 'Epsilon', 'Delta', 'After'],
    ['retry', 'More', 'Delta', 'After'],
    ['remove', 'Delta', 'Gamma', 'After'],
    ['locale', 'More', 'Delta', 'After'],
    ['copy', 'More', 'Delta', 'After'],
  ]) {
    test(`timeline ${width}px: ${action} keeps keyboard navigation at the page boundary`, async ({ page }) => {
      await reachFooter(page, width);
      const requested = ['append', 'terminal', 'retry'].includes(action);
      if (requested) await request(page);
      const original = await page.evaluate(() => window.api.items);
      const pages = [...original, epsilon];
      const patches = {
        append: { items: pages, loading: false },
        terminal: { items: pages, loading: false, hasMore: false },
        retry: { loading: false },
        remove: { hasMore: false },
        locale: { locale: 'en-US' },
        copy: { items: original },
      };
      await update(page, patches[action]);
      await expect(page.getByRole('status')).toHaveCount(0);
      await expect(page.locator('.palm-ui-timeline')).not.toHaveAttribute('aria-busy', 'true');
      await expect(page.getByRole('listitem')).toHaveCount(target === 'Epsilon' ? 5 : 4);
      await expect(button(page, target)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(button(page, previous)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(button(page, target)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(button(page, next)).toBeFocused();
      expect(await events(page)).toEqual(requested ? ['request'] : []);
    });
  }
}

for (const destination of ['After', 'Delta']) {
  test(`timeline does not reclaim focus from ${destination} after a slow request`, async ({ page }) => {
    await reachFooter(page, 320);
    await request(page);
    await page.keyboard.press(destination === 'After' ? 'Tab' : 'Shift+Tab');
    await expect(button(page, destination)).toBeFocused();
    const items = await page.evaluate(() => window.api.items);
    await update(page, { items: [...items, epsilon], loading: false, hasMore: false });
    await expect(button(page, destination)).toBeFocused();
    expect(await events(page)).toEqual(['request']);
  });
}

test('timeline retains the page boundary across partial delivery of noninteractive events', async ({ page }) => {
  await reachFooter(page, 320);
  await request(page);
  const items = await page.evaluate(() => window.api.items);
  await update(page, { items: [...items, { id: 'E', title: 'Epsilon' }, { id: 'Z', title: 'Zeta', details: 'More details' }] });
  await expect(page.getByRole('status')).toBeFocused();
  await update(page, { loading: false });
  const title = page.locator('.palm-ui-timeline__title').filter({ hasText: /^Epsilon$/ });
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute('tabindex', '-1');
  await page.keyboard.press('Tab');
  await expect(button(page, 'Zeta')).toBeFocused();
  expect(await events(page)).toEqual(['request']);
});

test('timeline moves to the empty state when the last page disappears', async ({ page }) => {
  await reachFooter(page, 320);
  await request(page);
  await update(page, { items: [], loading: false, hasMore: false });
  await expect(page.locator(':focus')).toHaveText('Empty');
  await page.keyboard.press('Tab');
  await expect(button(page, 'After')).toBeFocused();
  expect(await events(page)).toEqual(['request']);
});

async function reachBeta(page, width, motion, target) {
  await page.setViewportSize({ width, height: 640 });
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto('/tests/browser/timeline-focus.html?grouped');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByRole('heading')).toHaveText(['yesterday', 'today']);
  await page.locator('#before').focus();
  for (const name of ['Alpha', 'Beta', 'Details Beta', 'Edit Beta']) {
    await page.keyboard.press('Tab');
    await expect(button(page, name)).toBeFocused();
    if (name === target) break;
  }
}

for (const width of [320, 840]) {
  for (const [change, patch] of [
    ['timezone', { timeZone: 'America/New_York' }],
    ['ungroup', { groupByDay: false }],
    ['locale', { locale: 'en-GB' }],
  ]) {
    for (const [target, next] of [['Beta', 'Details Beta'], ['Details Beta', 'Edit Beta'], ['Edit Beta', 'Gamma']]) {
      test(`timeline ${width}px: ${change} preserves focus on ${target}`, async ({ page }) => {
        await reachBeta(page, width, 'reduce', target);
        await update(page, patch);
        await expect(page.getByRole('heading')).toHaveCount({ timezone: 1, ungroup: 0, locale: 2 }[change]);
        await expect(page.getByRole('listitem').filter({ has: button(page, 'Beta') })).toHaveAttribute('aria-current', 'step');
        await expect(button(page, 'Beta')).toHaveAttribute('aria-expanded', 'true');
        await expect(button(page, target)).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(button(page, next)).toBeFocused();
        expect(await page.evaluate(() => [window.api.expanded(), window.api.events])).toEqual([['Beta'], []]);
      });
    }
  }
}

for (const motion of ['reduce', 'no-preference']) {
  for (const target of ['Edit Beta', 'Beta', 'After']) {
    test(`timeline ${motion}: controlled collapse with focus on ${target}`, async ({ page }) => {
      await reachBeta(page, 320, motion, target === 'After' ? 'Beta' : target);
      if (target === 'After') await button(page, target).focus();
      await update(page, { expandedKeys: [] });
      const expected = target === 'After' ? 'After' : 'Beta';
      await expect(button(page, expected)).toBeFocused();
      await expect(button(page, 'Beta')).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByText('Edit Beta')).toBeHidden();
      await expect(button(page, expected)).toBeFocused();
      await page.keyboard.press(target === 'After' ? 'Shift+Tab' : 'Tab');
      await expect(button(page, target === 'After' ? 'Delta' : 'Gamma')).toBeFocused();
      expect(await page.evaluate(() => [window.api.expanded(), window.api.events])).toEqual([[], []]);
    });
  }
}

for (const method of ['pointer', 'Enter', 'Space']) {
  for (const controlled of [false, true]) {
    for (const target of ['Alpha', 'More']) {
      test(`Timeline respects canceled ${method} on ${target}, controlled=${controlled}`, async ({ page }) => {
        await page.goto('/tests/browser/timeline-focus.html' + (controlled ? '?controlled' : ''))
        const alpha = button(page, 'Alpha')
        const more = button(page, 'More')
        const action = button(page, target)
        await activate(action, method, true)
        expect(await events(page)).toEqual([])
        await expect(alpha).toHaveAttribute('aria-expanded', 'false')
        await expect(page.getByText('Details Alpha')).toBeHidden()
        await expect(more).toBeEnabled()
        await activate(action, method)
        if (target === 'Alpha') {
          await expect(alpha).toHaveAttribute('aria-expanded', 'true')
          await expect(page.getByText('Details Alpha')).toBeVisible()
          expect(await events(page)).toEqual([['Alpha']])
        } else {
          await expect(page.getByRole('status')).toHaveText('Loading')
          expect(await events(page)).toEqual(['request'])
        }
      })
    }
  }
}
