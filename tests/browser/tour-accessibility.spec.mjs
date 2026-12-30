import { test, expect } from './coverage-fixture.mjs';

const read = page => page.evaluate(() => tourAudit.read());

async function open(page, query) {
  await page.goto('/tests/browser/tour-accessibility.html?' + new URLSearchParams(query));
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const start = page.getByRole('button', { name: 'Start' });
  await start.focus();
  await page.keyboard.press('Enter');
  const next = page.getByRole('button', { name: 'Next' });
  await expect(next).toBeFocused();
  return { start, next };
}

async function expectDescription(dialog, description) {
  await expect(dialog).toHaveAccessibleDescription(description);
  if (!description) {
    await expect(dialog).not.toHaveAttribute('aria-describedby');
    await expect(dialog.locator('.palm-ui-tour__card > p')).toHaveCount(0);
    return;
  }
  const id = await dialog.getAttribute('aria-describedby');
  expect(id).toBeTruthy();
  const paragraph = dialog.locator('.palm-ui-tour__card > p');
  await expect(paragraph).toHaveAttribute('id', id);
  await expect(paragraph).toHaveText(description);
}

for (const progress of ['fraction', 'dots', 'bar']) {
  test(`Tour describes each ${progress} step with its visible explanation`, async ({ page }) => {
    const { start, next } = await open(page, { progress });
    await expectDescription(page.getByRole('dialog', { name: 'Alpha' }), 'First guidance');
    await page.keyboard.press('Enter');
    await expectDescription(page.getByRole('dialog', { name: 'Beta' }), 'Second guidance');
    for (const [mode, title, description] of [
      ['rewrite', 'Revised beta', 'Updated guidance'],
      ['omit', 'Revised beta', ''],
      ['empty', 'Revised beta', ''],
      ['restore', 'Beta', 'Second guidance'],
    ]) {
      await page.evaluate(mode => tourAudit.editStep(mode), mode);
      await expectDescription(page.getByRole('dialog', { name: title }), description);
      await expect(next).toBeFocused();
      expect(await read(page)).toMatchObject({ step: 1, open: true, updates: [1] });
    }
    await page.keyboard.press('Enter');
    const gamma = page.getByRole('dialog', { name: 'Gamma' });
    await expectDescription(gamma, 'Third guidance');
    await expect(gamma.getByRole('button', { name: 'Finish' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(start).toBeFocused();
    expect(await read(page)).toMatchObject({ step: 2, open: false, updates: [1, 2] });
  });
}

for (const editor of ['plain', 'noneditable', 'input', 'textarea', 'editable', 'plain-text', 'select']) {
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    test(`Tour routes ${key} on ${editor} custom content`, async ({ page }) => {
      await open(page, { editor });
      const field = page.locator('#editor');
      await field.focus();
      await expect(field).toBeFocused();
      const contenteditable = await page.evaluate(() => tourAudit.prepareCaret());
      expect(contenteditable).toBe(editor === 'editable' || editor === 'plain-text');
      await page.keyboard.press(key);
      const moves = editor === 'plain' || editor === 'noneditable';
      const destination = key === 'ArrowLeft' ? 0 : 2;
      await expect(page.getByRole('dialog', { name: moves ? (destination === 0 ? 'Alpha' : 'Gamma') : 'Beta' })).toBeVisible();
      expect(await read(page)).toMatchObject({
        step: moves ? destination : 1, open: true, updates: moves ? [destination] : [],
        tracedKeys: [{ key, trusted: true, stopped: moves, shift: false }],
      });
      if (!moves) await expect(field).toBeFocused();
      if (contenteditable || editor === 'input' || editor === 'textarea') {
        expect((await read(page)).caret).toBe(key === 'ArrowLeft' ? 3 : 5);
      }
    });
  }
}

test('Tour lets a modified arrow keep its default behavior on explicitly noneditable content', async ({ page }) => {
  await open(page, { editor: 'noneditable' });
  const field = page.locator('#editor');
  await field.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(field).toBeFocused();
  expect(await read(page)).toMatchObject({
    step: 1, open: true, updates: [],
    tracedKeys: [{ key: 'ArrowRight', trusted: true, stopped: false, shift: true }],
  });
});
