import { test, expect } from './coverage-fixture.mjs';

async function mount(page, shadow = false) {
  await page.goto('/tests/browser/cookie-consent-reactivity.html' + (shadow ? '?shadow' : ''));
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

const read = (page, name) => page.evaluate(name => consentAudit.state(name), name);
const update = (page, name, patch) => page.evaluate(({ name, patch }) => consentAudit.update(name, patch), { name, patch });
const edit = (page, name, action) => page.evaluate(({ name, action }) => consentAudit.edit(name, action), { name, action });
const launcher = (page, name) => page.locator('#' + name).locator('button').filter({ hasText: /^Settings$/ });
const dialog = (page, name) => page.getByRole('dialog', { name: `Cookie settings ${name}` });

async function open(page, name) {
  await launcher(page, name).focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page, name)).toBeVisible();
  await expect(dialog(page, name).getByRole('switch', { name: 'Analytics' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog(page, name).getByRole('button', { name: 'Close settings' })).toBeFocused();
}

const noChoice = { selection: null, choices: [], decisions: [] };

test('consent switches keep accessible descriptions through category edits and across instances', async ({ page }) => {
  await mount(page);
  const descriptionIds = [];
  for (const name of ['one', 'two']) {
    await open(page, name);
    const settings = dialog(page, name);
    const necessary = settings.getByRole('switch', { name: 'Necessary' });
    const preferences = settings.getByRole('switch', { name: 'Preferences' });
    const analytics = settings.getByRole('switch', { name: 'Analytics' });
    await expect(necessary).toBeChecked();
    await expect(necessary).toBeDisabled();
    await expect(necessary).toHaveAccessibleDescription('Remembers the session');
    await expect(analytics).toHaveAccessibleDescription('Counts visits');
    await expect(preferences).toHaveAccessibleDescription('');
    await expect(preferences).not.toHaveAttribute('aria-describedby');
    for (const control of [necessary, analytics]) {
      descriptionIds.push(await control.evaluate(input => {
        const id = input.getAttribute('aria-describedby');
        const paragraph = id && input.getRootNode().getElementById(id);
        return paragraph?.parentNode === input.closest('li') ? id : null;
      }));
    }
    await page.keyboard.press('Tab');
    await expect(analytics).toBeFocused();
    const original = await analytics.elementHandle();
    try {
      await edit(page, name, 'describe');
      const metrics = settings.getByRole('switch', { name: 'Metrics' });
      await expect(metrics).toHaveAccessibleDescription('Measures visits');
      await edit(page, name, 'omit');
      await expect(metrics).not.toHaveAttribute('aria-describedby');
      await expect(metrics).toHaveAccessibleDescription('');
      await edit(page, name, 'restore');
      await expect(analytics).toHaveAccessibleDescription('Counts visits');
      await expect(preferences).toHaveAccessibleDescription('Remembers preferences');
      expect(await analytics.evaluate((input, old) => input === old, original)).toBe(true);
      await expect(analytics).toBeFocused();
    } finally { await original.dispose(); }
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    expect(await read(page, name)).toEqual({ ...noChoice, settings: false, requests: [true, false] });
  }
  expect(descriptionIds.every(Boolean)).toBe(true);
  expect(new Set(descriptionIds).size).toBe(4);
});

for (const checked of [false, true]) {
  for (const direction of ['Tab', 'Shift+Tab']) {
    test(`consent moves focus from a newly required switch (${checked}, ${direction})`, async ({ page }) => {
      await mount(page, direction === 'Shift+Tab');
      const name = checked ? 'two' : 'one';
      await open(page, name);
      const settings = dialog(page, name);
      const analytics = settings.getByRole('switch', { name: 'Analytics' });
      await page.keyboard.press('Tab');
      await expect(analytics).toBeFocused();
      if (checked) await page.keyboard.press('Space');
      if (checked) await expect(analytics).toBeChecked();
      else await expect(analytics).not.toBeChecked();
      await edit(page, name, 'copy');
      await expect(analytics).toBeFocused();
      await edit(page, name, 'required');
      await expect(analytics).toBeDisabled();
      await expect(analytics).toBeChecked();
      await expect(settings.getByRole('button', { name: 'Save choices' })).toBeFocused();
      await page.keyboard.press(direction);
      const next = direction === 'Tab' ? settings.getByRole('button', { name: 'Close settings' }) : settings.getByRole('switch', { name: 'Preferences' });
      await expect(next).toBeFocused();
      expect(await read(page, name)).toEqual({ ...noChoice, settings: true, requests: [true] });
    });
  }
}

test('consent leaves an already focused optional switch alone when another becomes required', async ({ page }) => {
  await mount(page);
  await open(page, 'one');
  const settings = dialog(page, 'one');
  const preferences = settings.getByRole('switch', { name: 'Preferences' });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(preferences).toBeFocused();
  await edit(page, 'one', 'required');
  await expect(settings.getByRole('switch', { name: 'Analytics' })).toBeDisabled();
  await expect(preferences).toBeFocused();
  expect(await read(page, 'one')).toEqual({ ...noChoice, settings: true, requests: [true] });
});

for (const closeWith of ['Escape', 'Close settings']) {
  test(`consent Settings exposes its own controlled dialog and restores focus via ${closeWith}`, async ({ page, browserName }) => {
    await mount(page);
    const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
    const dialogIds = [];
    for (const name of ['one', 'two']) {
      const settingsButton = launcher(page, name);
      const settings = dialog(page, name);
      const close = async () => {
        if (closeWith === 'Escape') await page.keyboard.press('Escape');
        else await settings.getByRole('button', { name: closeWith }).press('Enter');
      };
      await expect(settingsButton).toHaveAccessibleName('Settings');
      await expect(settingsButton).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'false');
      const id = await settingsButton.evaluate(button => {
        const target = button.getRootNode().getElementById(button.getAttribute('aria-controls'));
        return target?.matches('dialog') && target.parentNode === button.closest('[id]') ? target.id : null;
      });
      expect(id).toBeTruthy();
      dialogIds.push(id);

      let launcherAx;
      if (cdp) {
        const { root } = await cdp.send('DOM.getDocument');
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#${name} [aria-haspopup="dialog"]` });
        launcherAx = async () => (await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0];
        const collapsed = await launcherAx();
        expect(collapsed).toMatchObject({ ignored: false, name: { value: 'Settings' } });
        expect(collapsed.properties).toEqual(expect.arrayContaining([
          expect.objectContaining({ name: 'hasPopup', value: expect.objectContaining({ value: 'dialog' }) }),
          expect.objectContaining({ name: 'expanded', value: expect.objectContaining({ value: false }) }),
        ]));
      }

      await update(page, name, { accepted: false });
      await settingsButton.focus();
      await page.keyboard.press('Enter');
      await expect(settings).toBeHidden();
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'false');
      expect(await read(page, name)).toEqual({ ...noChoice, settings: false, requests: [true] });
      await update(page, name, { accepted: true });
      await open(page, name);
      await expect(settings).toHaveAttribute('id', id);
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'true');
      if (launcherAx) expect(await launcherAx()).toMatchObject({ ignored: true });

      await update(page, name, { accepted: false });
      await close();
      await expect(settings).toBeVisible();
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'true');
      expect(await read(page, name)).toEqual({ ...noChoice, settings: true, requests: [true, true, false] });
      await update(page, name, { accepted: true });
      await close();
      await expect(settings).toBeHidden();
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'false');
      await expect(settingsButton).toBeFocused();
      await update(page, name, { settings: true });
      await expect(settings).toBeVisible();
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'true');
      await update(page, name, { settings: false });
      await expect(settings).toBeHidden();
      await expect(settingsButton).toHaveAttribute('aria-expanded', 'false');
      await expect(settingsButton).toBeFocused();
      expect(await read(page, name)).toEqual({ ...noChoice, settings: false, requests: [true, true, false, false] });
    }
    expect(new Set(dialogIds).size).toBe(2);
  });
}
