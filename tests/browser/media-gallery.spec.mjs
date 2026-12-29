import { test, expect } from './coverage-fixture.mjs'

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/media-images.html')
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
})

async function veto(button) {
  await button.evaluate(el => el.parentElement.addEventListener('click', event => {
    event.preventDefault()
    window.canceled = event.isTrusted && event.defaultPrevented
  }, { capture: true, once: true }))
}

for (const input of ['pointer', 'Enter', 'Space']) {
  test('a canceled ' + input + ' keeps the image pin unchanged', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Color Image' })
    const activate = () => input === 'pointer' ? button.click() : button.press(input)
    for (const pinned of [false, true]) {
      await veto(button)
      await activate()
      expect(await page.evaluate(() => window.canceled)).toBe(true)
      expect(await button.getAttribute('aria-pressed')).toBe(String(pinned))
      await activate()
      await expect(button).toHaveAttribute('aria-pressed', String(!pinned))
    }
  })
}

for (const key of ['Enter', 'Space']) {
  test('a canceled gallery ' + key + ' does not repeat the rejected focus proposal', async ({ page }) => {
    const beta = page.getByRole('button', { name: 'Beta' })
    await page.evaluate(() => api.allow(false))
    await beta.focus()
    expect(await page.evaluate(() => api.events)).toEqual(['b'])
    await page.evaluate(() => { api.events.length = 0; api.allow(true) })
    await veto(beta)
    await page.keyboard.press(key)
    expect(await page.evaluate(() => [window.canceled, api.events, api.selected.value])).toEqual([true, [], 'a'])
    await expect(beta).toBeFocused()
    await expect(beta).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press(key)
    await expect(beta).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => api.events)).toEqual(['b'])
  })
}

test('reordering the focused rejected selection is silent', async ({ page }) => {
  await page.evaluate(() => api.allow(false))
  const beta = page.getByRole('button', { name: 'Beta' })
  await beta.focus()
  await page.evaluate(() => api.reorder())
  await expect(beta).toBeFocused()
  await expect(beta).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => api.events)).toEqual(['b'])
})

for (const dir of ['ltr', 'rtl']) {
  for (const [width, orientation] of [[640, 'horizontal'], [288, 'horizontal'], [640, 'vertical']]) {
    test('gallery follows physical direction at ' + [width, orientation, dir].join(' '), async ({ page }) => {
      await page.evaluate(({ width, dir, orientation }) => {
        document.getElementById('app').style.width = width + 'px'
        document.documentElement.dir = dir
        api.orientation.value = orientation
        api.setItems([...api.items.value, { id: 'c', title: 'Gamma' }])
      }, { width, dir, orientation })
      const buttons = page.locator('.palm-ui-expanding-gallery__panel')
      const row = width === 640 && orientation === 'horizontal'
      const keys = row ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
      const order = await buttons.evaluateAll((els, row) => els.map(el => {
        const rect = el.getBoundingClientRect()
        return row ? rect.x : rect.y
      }), row)
      expect(new Set(order).size).toBe(3)
      const physical = [0, 1, 2].sort((a, b) => order[a] - order[b])
      for (const accept of [false, true]) {
        for (const [key, index] of [[keys[0], physical[0]], [keys[1], physical[2]], ['Home', 0], ['End', 2]]) {
          await page.evaluate(accept => {
            api.allow(accept)
            api.selected.value = 'b'
            api.events.length = 0
          }, accept)
          await buttons.nth(1).focus()
          await page.keyboard.press(key)
          expect(await buttons.nth(index).evaluate(el => el === document.activeElement), key).toBe(true)
          await expect(buttons.nth(accept ? index : 1)).toHaveAttribute('aria-pressed', 'true')
          expect(await page.evaluate(() => api.events)).toEqual(['abc'[index]])
        }
      }
    })
  }
}
