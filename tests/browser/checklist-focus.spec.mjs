import { test, expect } from './coverage-fixture.mjs';

async function mount(page, variant = 'card', shadow = false) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tests/browser/checklist-focus.html?variant=' + variant + (shadow ? '&shadow' : ''));
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#before').focus();
}

async function reach(page, count) {
  for (let i = 0; i < count; i++) await page.keyboard.press('Tab');
}

async function settledFocus(page) {
  return page.evaluate(async () => {
    // A disabled input can still be active until the browser's next rendering step.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const { host } = window.api;
    const active = host.getRootNode().activeElement;
    return active?.getAttribute('aria-label') || active?.textContent?.trim() || null;
  });
}

const events = page => page.evaluate(() => window.api.events);
const checkbox = page => page.getByRole('checkbox', { name: 'Profile' });

for (const variant of ['card', 'inline']) {
  for (const change of ['remove row', 'remove details', 'rename', 'complete']) {
    test(`checklist ${variant} reconciles a manually expanded task after ${change}`, async ({ page }) => {
      await mount(page, variant);
      const before = page.getByRole('button', { name: 'Before' });
      const profile = page.getByRole('button', { name: 'Profile', exact: true });
      const team = page.getByRole('button', { name: 'Team', exact: true });
      await reach(page, 2);
      await expect(profile).toBeFocused();
      await expect(profile).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('ArrowDown');
      await expect(team).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(team).toHaveAttribute('aria-expanded', 'true');
      await expect(profile).toHaveAttribute('aria-expanded', 'false');
      await before.focus();

      await page.evaluate(change => {
        const { update, items: [a, b, c] } = window.api;
        if (change === 'remove row') return update({ items: [a, c] });
        if (change === 'remove details') return update({ items: [a, { id: b.id, title: b.title }, c] });
        if (change === 'rename') return update({ items: [a, { ...b, title: 'New team' }, c] });
        return update({ modelValue: ['b'] });
      }, change);
      if (change === 'rename') {
        await expect(page.getByRole('button', { name: 'New team', exact: true })).toHaveAttribute('aria-expanded', 'true');
      } else {
        await expect(profile).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('button', { name: 'Edit profile' })).toBeVisible();
        if (change.startsWith('remove')) await expect(team).toHaveCount(0);
      }
      await expect(before).toBeFocused();
      await page.evaluate(() => window.api.update({ items: window.api.items, modelValue: [] }));
      const retained = change === 'rename';
      await expect(team).toHaveAttribute('aria-expanded', String(retained));
      await expect(profile).toHaveAttribute('aria-expanded', String(!retained));
      await expect(before).toBeFocused();
      expect(await events(page)).toEqual([]);
    });
  }
}

test('checklist keeps an intentionally collapsed disclosure after an unrelated task edit', async ({ page }) => {
  await mount(page);
  const profile = page.getByRole('button', { name: 'Profile', exact: true });
  await reach(page, 2);
  await page.keyboard.press('Enter');
  await expect(profile).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => {
    const { update, items: [a, , c] } = window.api;
    return update({ items: [a, c] });
  });
  await expect(profile).toHaveAttribute('aria-expanded', 'false');
  await expect(profile).toBeFocused();
  expect(await events(page)).toEqual([]);
});

for (const variant of ['card', 'inline']) {
  for (const details of [true, false]) {
    test(`checklist ${variant}, details ${details} keeps temporary completion focus and recovers on permanent completion`, async ({ page }) => {
      await mount(page, variant);
      await page.evaluate(async details => {
        const { update, items } = window.api;
        if (!details) {
          window.api.items = [{ id: 'a', title: 'Profile' }, ...items.slice(1)];
          await update({ items: window.api.items });
        }
      }, details);
      await reach(page, 1);
      await expect(checkbox(page)).toBeFocused();
      await page.evaluate(() => window.api.update({ modelValue: ['a'] }));
      await expect(checkbox(page)).toBeChecked();
      await expect(checkbox(page)).toBeEnabled();
      await expect(checkbox(page)).toBeFocused();
      await page.evaluate(() => window.api.update({ modelValue: [] }));
      await expect(checkbox(page)).not.toBeChecked();
      await page.evaluate(() => {
        const { update, items: [a, b, c] } = window.api;
        return update({ items: [{ ...a, done: true }, b, c] });
      });
      await expect(checkbox(page)).toBeChecked();
      await expect(checkbox(page)).toBeDisabled();
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
      const target = await settledFocus(page);
      if (details) {
        expect(target).toBe('Profile');
        await expect(page.getByRole('button', { name: 'Profile', exact: true })).toBeFocused();
      } else {
        expect(target).toBe('Setup');
        await expect(page.getByRole('region', { name: 'Setup' })).toBeFocused();
      }
      await reach(page, 1);
      await expect(page.getByRole('checkbox', { name: 'Team' })).toBeFocused();
      expect(await events(page)).toEqual([]);
    });
  }
}

for (const [index, name] of ['checkbox', 'disclosure', 'action'].entries()) {
  for (const removal of ['details', 'row']) {
    test(`checklist focuses a surviving control after removing ${removal} from the focused ${name}`, async ({ page }) => {
      await mount(page);
      await reach(page, index + 1);
      const target = [checkbox(page), page.getByRole('button', { name: 'Profile', exact: true }),
        page.getByRole('button', { name: 'Edit profile' })][index];
      await expect(target).toBeFocused();
      await page.evaluate(removal => {
        const { update, items: [a, b, c] } = window.api;
        return update({ items: removal === 'row' ? [b, c] : [{ id: a.id, title: a.title }, b, c] });
      }, removal);
      const panel = page.getByRole('region', { name: 'Setup' });
      expect(await settledFocus(page)).toBe(removal === 'row' ? 'Setup' : 'Profile');
      await expect(removal === 'row' ? panel : checkbox(page)).toBeFocused();
      await reach(page, 1);
      await expect(page.getByRole('checkbox', { name: 'Team' })).toBeFocused();
      expect(await events(page)).toEqual([]);
    });
  }
}

for (const shadow of [false, true]) {
  test(`checklist retains the same action across immutable edits, closed shadow ${shadow}`, async ({ page }) => {
    await mount(page, 'card', shadow);
    await reach(page, 3);
    expect(await settledFocus(page)).toBe('Edit profile');
    await page.evaluate(() => {
      const { host } = window.api;
      window.original = host.getRootNode().activeElement;
    });
    for (const edit of ['unrelated', 'copy', 'title', 'label']) {
      await page.evaluate(edit => {
        const { update, items: [a, b, c] } = window.api;
        const next = edit === 'unrelated' ? [a, { ...b }, c] :
          [{ ...a, title: edit === 'title' ? 'Edited profile' : a.title,
            action: edit === 'label' ? { label: 'Update profile' } : a.action }, b, c];
        return update({ items: next });
      }, edit);
      expect(await settledFocus(page)).toBe(edit === 'label' ? 'Update profile' : 'Edit profile');
      expect(await page.evaluate(() => window.api.host.getRootNode().activeElement === window.original)).toBe(true);
    }
    await reach(page, 1);
    expect(await settledFocus(page)).toBe('Team');
    expect(await events(page)).toEqual([]);
  });
}

test('checklist keeps focus outside, and handles a disabled checkbox inside closed shadow', async ({ page }) => {
  await mount(page, 'card', true);
  await reach(page, 1);
  const mark = index => page.evaluate(index => {
    const { update, items } = window.api;
    return update({ items: items.map((item, i) => i === index ? { ...item, done: true } : item) });
  }, index);
  await mark(1);
  expect(await settledFocus(page)).toBe('Profile');
  await mark(0);
  expect(await settledFocus(page)).toBe('Profile');
  expect(await page.evaluate(() => window.api.host.getRootNode().activeElement?.tagName)).toBe('BUTTON');
  await page.locator('#after').focus();
  await mark(1);
  await expect(page.locator('#after')).toBeFocused();
  expect(await events(page)).toEqual([]);
});

test('checklist keeps the active secondary link through sibling edits and falls back when it goes away', async ({ page }) => {
  await mount(page);
  await page.evaluate(() => {
    const { update, items: [a, b, c] } = window.api;
    return update({ items: [{ ...a, secondaryAction: { label: 'Read guide', href: '/guide' } }, b, c] });
  });
  await reach(page, 4);
  const link = page.getByRole('link', { name: 'Read guide' });
  await expect(link).toBeFocused();
  await page.evaluate(() => {
    const { update, items: [a, b, c] } = window.api;
    return update({ items: [{ ...a, action: undefined, description: 'More', secondaryAction: { label: 'Guide', href: '/more' } }, b, c] });
  });
  const retained = page.getByRole('link', { name: 'Guide' });
  await expect(retained).toBeFocused();
  await expect(retained).toHaveAttribute('href', /\/more$/);
  await page.evaluate(() => window.api.update({ items: window.api.items }));
  expect(await settledFocus(page)).toBe('Profile');
  await expect(page.getByRole('button', { name: 'Profile', exact: true })).toBeFocused();
  await reach(page, 1);
  await expect(page.getByRole('button', { name: 'Edit profile' })).toBeFocused();
  expect(await events(page)).toEqual([]);
});

test('checklist closes the active action on completion without moving an existing disclosure focus', async ({ page }) => {
  await mount(page);
  await reach(page, 3);
  await expect(page.getByRole('button', { name: 'Edit profile' })).toBeFocused();
  await page.evaluate(() => window.api.update({ modelValue: ['a'] }));
  const disclosure = page.getByRole('button', { name: 'Profile', exact: true });
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await expect(disclosure).toBeFocused();
  await page.evaluate(() => {
    const { update, items: [a, b, c] } = window.api;
    return update({ items: [{ ...a, done: true }, b, c] });
  });
  expect(await settledFocus(page)).toBe('Profile');
  await expect(disclosure).toBeFocused();
  expect(await events(page)).toEqual([]);
});

async function ignoredKey(page, target, key) {
  await page.evaluate(() => document.addEventListener('keydown', event => event.preventDefault(), { once: true, capture: true }));
  await page.keyboard.press(key);
  await expect(target).toBeFocused();
  const accepted = await target.evaluate((button, key) => button.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: true })
  ), key);
  expect(accepted).toBe(true);
  await expect(target).toBeFocused();
}

for (const origin of ['panel', 'checkbox', 'launcher', 'card']) {
  test(`Checklist inside Dialog handles only its own Escape from ${origin}`, async ({ page }) => {
    const variant = origin === 'card' ? 'card' : 'floating';
    await page.goto('/tests/browser/checklist-focus.html?dialog&variant=' + variant);
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    const before = page.locator('#before');
    const dialog = page.getByRole('dialog');
    const launcher = page.getByRole('button', { name: 'Setup', exact: true });
    const panel = page.getByRole('region', { name: 'Setup' });
    const lock = () => page.evaluate(() => [document.documentElement, document.body].map(node => node.style.overflowY));
    await before.press('Enter');
    await expect(dialog).toBeVisible();
    if (origin === 'panel' || origin === 'checkbox') {
      await launcher.press('Enter');
      await expect(panel).toBeFocused();
      const target = origin === 'panel' ? panel : checkbox(page);
      await target.focus();
      await ignoredKey(page, target, 'Escape');
      await page.keyboard.press('Escape');
      await expect(launcher).toBeFocused();
      await expect(panel).toBeHidden();
      await expect(dialog).toBeVisible();
      expect(await lock()).toEqual(['hidden', 'hidden']);
    } else {
      await (origin === 'launcher' ? launcher : checkbox(page)).focus();
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(before).toBeFocused();
    expect(await lock()).toEqual(['', '']);
    expect(await events(page)).toEqual([]);
  });
}

for (const variant of ['card', 'floating']) {
  test(`Checklist ${variant} ignores canceled and composing task navigation`, async ({ page }) => {
    await mount(page, variant);
    if (variant === 'floating') await page.getByRole('button', { name: 'Setup' }).press('Enter');
    await page.evaluate(() => window.api.update({
      items: [...window.api.items.slice(0, 2), { id: 'c', title: 'Project', description: 'Create project' }],
    }));
    const team = page.getByRole('button', { name: 'Team' });
    for (const [key, name] of [['ArrowUp','Profile'], ['ArrowDown','Project'], ['Home','Profile'], ['End','Project']]) {
      await team.focus();
      await ignoredKey(page, team, key);
      await page.keyboard.press(key);
      await expect(page.getByRole('button', { name, exact: true })).toBeFocused();
      await expect(page.getByRole('button', { name: 'Profile', exact: true })).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
      expect(await events(page)).toEqual([]);
    }
  });
}
