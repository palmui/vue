import { test, expect } from './coverage-fixture.mjs'

const fixture = '/tests/browser/field-input-contract.html?'

for (const counter of ['text', 'progress']) {
  for (const edited of [false, true]) {
    test(`a rejected edit at maxlength zero is silent (${counter}, ${edited ? 'after an edit' : 'initially empty'})`, async ({ page }) => {
      const query = new URLSearchParams({ limit: '', counter })
      if (!edited) query.set('empty', '')
      await page.goto(fixture + query)
      await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
      const input = page.getByRole('textbox', { name: 'Project' })
      const state = () => page.evaluate(() => fieldAudit.state())
      await page.getByRole('button', { name: 'Before' }).focus()
      await page.keyboard.press('Tab')
      await expect(input).toBeFocused()
      const updates = []
      if (edited) {
        await page.keyboard.press('End')
        await page.keyboard.press('d')
        updates.push('abcd')
        expect(await state()).toMatchObject({ value: 'abcd', model: 'abcd', submitted: 'abcd', updates,
          inputEvents: [{ trusted: true, data: 'd' }] })
        await page.evaluate(() => fieldAudit.clearAtLimit())
      }
      const empty = { value: '', model: '', limit: 0, submitted: '', updates, focused: true }
      expect(await state()).toMatchObject(empty)
      await page.keyboard.press('a')
      await page.keyboard.press('b')
      const rejected = await state()
      expect(rejected).toMatchObject(empty)
      expect(rejected.description[0]).toBe('Project hint')
      expect(rejected.counter).toMatch(/0\s*\/\s*0/)
      expect(rejected.inputEvents.every(event => event.trusted)).toBe(true)

      await page.evaluate(() => fieldAudit.allowOne())
      await page.keyboard.press('c')
      expect(await state()).toMatchObject({ value: 'c', model: 'c', limit: 1, submitted: 'c', updates: [...updates, 'c'], focused: true })
    })
  }
}

for (const variant of ['standard', 'underline']) {
  for (const change of ['variant', 'origin', 'size', 'variant with focus outside']) {
    test(`Field keeps the same editor after ${change} from ${variant}`, async ({ page }) => {
      await page.goto(fixture + new URLSearchParams({ variant }))
      await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
      const input = page.getByRole('textbox', { name: 'Project' })
      const before = page.getByRole('button', { name: 'Before' })
      const after = page.getByRole('button', { name: 'After' })
      const state = () => page.evaluate(() => fieldAudit.state())
      await before.focus()
      await page.keyboard.press('Tab')
      await expect(input).toBeFocused()
      for (const key of ['Home', 'ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowRight']) await page.keyboard.press(key)
      const expected = { value: 'abcdef', model: 'abcdef', submitted: 'abcdef', updates: [], inputEvents: [],
        selection: [1, 3], focused: true, sameInput: true, focusEvents: ['focus'] }
      expect(await state()).toMatchObject(expected)
      const outside = change === 'variant with focus outside'
      if (outside) await after.focus()
      await page.evaluate(change => fieldAudit.changePresentation(change), outside ? 'variant' : change)
      const currentVariant = change.startsWith('variant') ? (variant === 'standard' ? 'underline' : 'standard') : variant
      await expect(page.locator('.palm-ui-field')).toHaveClass(new RegExp(`palm-ui-field--${currentVariant}`))
      await expect(page.locator('.palm-ui-field__underline')).toHaveCount(currentVariant === 'underline' ? 1 : 0)
      expect(await state()).toMatchObject(outside ? { ...expected, focused: false, focusEvents: ['focus', 'blur'] } : expected)
      if (!outside) await page.keyboard.press('Tab')
      await expect(after).toBeFocused()
    })
  }
}
