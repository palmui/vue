import { test, expect } from './coverage-fixture.mjs';

async function mount(page, theme, reducedMotion, forcedColors = 'none') {
  await page.emulateMedia({ reducedMotion, forcedColors });
  await page.goto('/tests/browser/subscription.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(theme => { document.documentElement.dataset.palmTheme = theme; }, theme);
  await page.locator('#before').focus();
  return page.getByRole('button', { name: 'Subscribe' });
}

const state = page => page.evaluate(() => [window.api.subscribed, window.api.events]);

for (const scenario of ['interrupted', 'completed', 'initially reduced']) {
  for (const [theme, key] of [['midnight', 'Space'], ['paper', 'Enter']]) {
    test(`subscription ${theme} ${key}: restoring motion after ring (${scenario}) does not replay it`, async ({ page }) => {
      const reduced = scenario === 'initially reduced';
      const button = await mount(page, theme, reduced ? 'reduce' : 'no-preference');
      await button.evaluate(button => {
        window.rings = [];
        for (const type of ['animationstart', 'animationcancel', 'animationend']) {
          button.addEventListener(type, event => {
            if (event.target === button.querySelector('svg')) window.rings.push(event.type);
          });
        }
      });
      const rings = () => page.evaluate(() => window.rings);
      await page.keyboard.press('Tab');
      await expect(button).toBeFocused();
      const bounds = await button.boundingBox();
      await page.keyboard.press(key);
      const glyph = button.locator('svg');
      const expected = [];
      if (scenario === 'interrupted') {
        await page.waitForFunction(() => window.rings.includes('animationstart'));
        const duration = await glyph.evaluate(el => el.getAnimations()[0].effect.getComputedTiming().endTime);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        expected.push('animationstart', 'animationcancel');
        await expect.poll(rings).toEqual(expected);
        // Keep motion reduced past the original animation's entire lifetime.
        await page.evaluate(ms => new Promise(resolve => setTimeout(resolve, ms)), duration);
      } else if (!reduced) {
        expected.push('animationstart', 'animationend');
        await expect.poll(rings).toEqual(expected);
        await page.emulateMedia({ reducedMotion: 'reduce' });
      }
      await expect(glyph).toHaveCSS('animation-name', 'none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: no-preference)').matches);
      const playback = await glyph.evaluate(async el => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return [el.getAnimations().length, getComputedStyle(el).transform];
      });
      expect(await rings()).toEqual(expected);
      expect(playback).toEqual([0, 'none']);
      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(await button.boundingBox()).toEqual(bounds);
      expect(await state(page)).toEqual([true, [true]]);

      await page.keyboard.press(key);
      await expect.poll(rings).toEqual([...expected, 'animationstart', 'animationend']);
      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(await state(page)).toEqual([false, [true, false]]);
    });
  }
}

test('a second subscription change during a ring completes its own animation', async ({ page }) => {
  const button = await mount(page, 'paper', 'no-preference');
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await button.evaluate(el => {
    window.changes = [];
    for (const type of ['animationstart', 'animationend']) {
      el.addEventListener(type, event => {
        if (event.target === el.querySelector('svg')) window.changes.push([el.getAttribute('aria-pressed'), type]);
      });
    }
  });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.changes.length);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.changes)).toEqual([
    ['true', 'animationstart'], ['false', 'animationstart'], ['false', 'animationend'],
  ]);
  expect(await state(page)).toEqual([false, [true, false]]);
  await expect(button).toBeFocused();
});
