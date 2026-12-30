import { test, expect } from './coverage-fixture.mjs'
import { activate } from './activation.mjs'

const radio = (page, name) => page.getByRole('radio', { name, exact: true })
async function selection(page, name, proposals) {
  await expect(page.getByRole('radio', { checked: true })).toHaveAccessibleName(name)
  await expect(page.locator('[role="radio"][tabindex="0"]')).toHaveAccessibleName(name)
  expect(await page.evaluate(() => window.proposals)).toEqual(proposals)
}

for (const method of ['pointer', 'Enter', 'Space']) {
  for (const readonly of [false, true]) {
    test(`TonePicker honors canceled ${method} clicks, readonly=${readonly}`, async ({ page }) => {
      await page.goto('/tests/browser/tone-picker.html' + (readonly ? '?readonly' : ''))
      const green = radio(page, 'Green')
      await activate(green, method, true)
      await selection(page, 'Accent', [])
      await activate(green, method)
      await selection(page, readonly ? 'Accent' : 'Green', readonly ? [] : ['green'])
    })
  }
}

for (const mode of ['accept', 'reject', 'handoff']) {
  for (const [key, name] of [['ArrowLeft', 'Blue'], ['ArrowRight', 'Green'], ['Home', 'Blue'], ['End', 'Green']]) {
    test(`TonePicker follows the parent decision on ${key}: ${mode}`, async ({ page }) => {
      await page.goto('/tests/browser/tone-picker.html?' + mode)
      await expect(radio(page, 'Red')).toBeDisabled()
      await page.locator('#before').focus()
      await page.keyboard.press('Tab')
      await expect(radio(page, 'Accent')).toBeFocused()
      await page.keyboard.press(key)
      const selected = mode === 'reject' ? 'Accent' : name
      await selection(page, selected, [name.toLowerCase()])
      await expect(mode === 'handoff' ? page.locator('#after') : radio(page, selected)).toBeFocused()
      if (mode !== 'handoff') await page.keyboard.press('Tab')
      await expect(page.locator('#after')).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(radio(page, selected)).toBeFocused()
    })
  }
}
