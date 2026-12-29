import { test, expect } from './coverage-fixture.mjs';

for (const mode of ['document', 'open', 'closed']) {
  test(`trigger veto keeps state and draft on click and Space in ${mode}`, async ({ page }) => {
    await page.goto('/tests/browser/color-picker.html?tree=' + mode);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    const trigger = await page.evaluateHandle(() => window.api.host.querySelector('.palm-ui-color-picker__trigger'));
    const veto = () => page.evaluate(() => {
      window.api.canceled = false;
      window.api.host.addEventListener('click', event => {
        event.preventDefault();
        window.api.canceled = event.isTrusted && event.defaultPrevented;
      }, { capture: true, once: true });
    });
    const state = () => page.evaluate(() => {
      const { host, events } = window.api;
      const button = host.querySelector('.palm-ui-color-picker__trigger');
      const panel = host.querySelector('.palm-ui-color-picker__popup');
      return {
        expanded: button.getAttribute('aria-expanded'),
        panel: panel ? panel.matches(':popover-open') : null,
        draft: panel?.querySelector('input')?.value ?? null,
        events,
      };
    });
    const closed = { expanded: 'false', panel: null, draft: null, events: [] };
    await veto();
    await trigger.click();
    expect(await page.evaluate(() => window.api.canceled)).toBe(true);
    expect(await state()).toEqual(closed);
    await trigger.click();
    await expect.poll(state).toEqual({ expanded: 'true', panel: true, draft: '#ff0000', events: [] });
    const field = await page.evaluateHandle(() => window.api.host.querySelector('input'));
    await field.fill('#abc123');
    await veto();
    await trigger.press('Space');
    expect(await page.evaluate(() => window.api.canceled)).toBe(true);
    expect(await state()).toEqual({ expanded: 'true', panel: true, draft: '#abc123', events: [] });
    expect(await field.evaluate(node => node === window.api.host.querySelector('input'))).toBe(true);
    await trigger.press('Space');
    await expect.poll(state).toEqual(closed);
  });
}
