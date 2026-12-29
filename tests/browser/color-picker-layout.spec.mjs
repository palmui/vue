import { test, expect } from './coverage-fixture.mjs';

async function verifyRow(field, clearable) {
  const metrics = await field.evaluate(input => {
    const content = input.closest('.palm-ui-color-picker__content');
    const style = getComputedStyle(input);
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = style.fontSize + ' ' + style.fontFamily;
    const available = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const bounds = content.getBoundingClientRect();
    const covered = [];
    const controls = [...content.querySelectorAll('button, input')].filter(el => el.getClientRects().length);
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (r.left < bounds.left - 1 || r.right > bounds.right + 1 || r.bottom > bounds.bottom + 1 ||
          r.top < bounds.top - 1 || !el.contains(hit)) covered.push(el.getAttribute('aria-label'));
    }
    return {
      available, required: canvas.measureText(input.value).width,
      overflow: content.scrollWidth - content.clientWidth, covered, count: controls.length,
    };
  });
  expect(metrics.available).toBeGreaterThanOrEqual(Math.floor(metrics.required));
  expect(metrics.overflow).toBeLessThanOrEqual(1);
  expect(metrics.covered).toEqual([]);
  expect(metrics.count).toBe(clearable ? 5 : 4);
}

for (const [width, size] of [[320, 32], [420, 32], [320, 16], [840, 32]]) {
  for (const clearable of [true, false]) {
    test(`color editing at ${width}px, ${size}px text, clearable ${clearable}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/tests/browser/color-picker.html');
      await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
      await page.evaluate(({ size, clearable }) => {
        document.documentElement.style.fontSize = size + 'px';
        document.querySelector('#host').style.cssText = 'padding:16px';
        window.EyeDropper = class { open() { throw new Error('Unexpected screen request'); } };
        Object.assign(window.api.props, { clearable, locale: clearable ? 'ru' : 'en', modelValue: '#223344' });
      }, { size, clearable });
      const trigger = page.locator('.palm-ui-color-picker__trigger');
      const field = page.locator('.oe-color-hex');
      await trigger.press('Enter');
      await expect(page.locator('.oe-color-sv')).toBeFocused();
      await expect(field).toHaveValue('#223344');
      await verifyRow(field, clearable);
      for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
      await expect(field).toBeFocused();
      await field.fill('#44556601');
      await verifyRow(field, clearable);
      const action = page.locator(clearable ? '.oe-color-btn--remove' : '.oe-color-btn--apply');
      if (width === 320) {
        for (let i = 0; i < (clearable ? 3 : 2); i++) await page.keyboard.press('Tab');
        await expect(action).toBeFocused();
        await page.keyboard.press('Space');
      } else await action.click();
      const expected = clearable ? null : '#44556601';
      expect(await page.evaluate(() => [window.api.props.modelValue, window.api.events])).toEqual([expected, [expected]]);
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  }
}
