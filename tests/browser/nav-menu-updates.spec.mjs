import { test, expect } from './coverage-fixture.mjs'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const link = (page, name) => page.getByRole('link', { name, exact: true })
const events = page => page.evaluate(() => window.menuAudit.events)

async function mount(page, params) {
  await page.goto('/tests/browser/nav-menu-updates.html?' + params)
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
  await page.locator('#before').focus()
  await page.keyboard.press('Tab')
  if (params.includes('desktop')) {
    await expect(button(page, 'Products')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(link(page, 'Alpha')).toBeFocused()
  } else {
    await expect(button(page, 'Open menu')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(button(page, 'Products')).toBeVisible()
  }
}

for (const mode of ['desktop', 'inline', 'drawer']) for (const source of ['model', 'path']) {
  test(`NavMenu marks the current featured destination and its section: ${mode} ${source}`, async ({ page }) => {
    await mount(page, mode + '&' + source)
    const products = button(page, 'Products')
    const color = () => products.evaluate(el => getComputedStyle(el).color)
    const initial = await color()
    const select = value => page.evaluate(value => { window.menuAudit.current.value = value }, value)
    if (mode !== 'desktop') {
      await expect(products).toHaveAttribute('aria-expanded', 'false')
      await expect(products).toHaveAttribute('data-active')
      await expect(products).not.toHaveAttribute('aria-current')
      await select('docs')
      await expect(link(page, 'Docs')).toHaveAttribute('aria-current', 'page')
      await expect(products).not.toHaveAttribute('data-active')
      expect(await color()).not.toBe(initial)
      await select('alpha')
      expect(await color()).toBe(initial)
      await products.press('Enter')
    }
    for (const [value, name] of [['feature', 'Featured guide'], ['alpha', 'Alpha'], ['feature', 'Featured guide']]) {
      await select(value)
      await expect(link(page, name)).toHaveAttribute('aria-current', 'page')
      await expect(link(page, name)).toHaveAttribute('data-active')
      await expect(page.getByRole('link').and(page.locator('[aria-current=page]'))).toHaveCount(1)
    }
  })
}

for (const change of ['remove entry', 'disable group', 'replace group', 'remove group', 'remove panel', 'replace list', 'handoff']) {
  test(`NavMenu reconciles an open popup on ${change}`, async ({ page }) => {
    await mount(page, 'desktop&controlled')
    const products = button(page, 'Products')
    await page.evaluate(change => {
      const { items } = window.menuAudit
      const group = items.value[0]
      if (change === 'remove entry') group.panel.groups[0].items.shift()
      else if (change === 'remove panel') delete group.panel
      else if (change === 'remove group') items.value.splice(0, 1)
      else if (change === 'replace group') items.value[0] = { ...group, disabled: true }
      else if (change === 'replace list') items.value = items.value.slice(1)
      else group.disabled = true
      if (change === 'handoff') document.querySelector('#after').focus()
    }, change)
    if (change === 'remove entry') {
      await expect(link(page, 'Beta')).toBeFocused()
      await expect(products).toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('ArrowDown')
      await expect(link(page, 'Featured guide')).toBeFocused()
      expect(await events(page)).toEqual([['group', 'products']])
      return
    }
    await expect(link(page, 'Alpha')).toBeHidden()
    const target = change === 'handoff' ? page.locator('#after') : change === 'remove panel' ? products : link(page, 'Docs')
    await expect(target).toBeFocused()
    if (change.includes('disable') || change === 'replace group') await expect(products).toHaveAttribute('aria-expanded', 'false')
    await page.evaluate(() => window.menuAudit.reset())
    await expect(products).toHaveAttribute('aria-expanded', 'false')
    await expect(link(page, 'Alpha')).toBeHidden()
    expect(await events(page)).toEqual([['group', 'products'], ['group', null]])
  })
}

test('inline NavMenu consumes Escape only on its expanded toggle', async ({ page }) => {
  await mount(page, 'inline')
  const toggle = button(page, 'Close menu')
  await expect(toggle).toBeFocused()
  await page.evaluate(() => {
    window.escapes = []
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') window.escapes.push(event.defaultPrevented)
    })
    document.addEventListener('keydown', event => event.preventDefault(), { once: true, capture: true })
  })
  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Open menu')).toBeFocused()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => window.escapes)).toEqual([true, false])
  expect(await events(page)).toEqual([['mobile', true], ['mobile', false]])
})

for (const action of ['escape', 'toggle', 'outside', 'drawer', 'keepGroup']) {
  test(`mobile NavMenu reopens with the accepted group state after ${action}`, async ({ page }) => {
    const independent = action === 'keepGroup'
    await mount(page, independent ? 'controlled&keepGroup' : action)
    const products = button(page, 'Products'), alpha = link(page, 'Alpha')
    await products.press('Enter')
    await expect(alpha).toBeVisible()
    await alpha.focus()
    if (action === 'outside') await page.locator('#after').click()
    else if (action === 'toggle') await button(page, 'Close menu').press('Enter')
    else await page.keyboard.press('Escape')
    const toggle = button(page, 'Open menu')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(action === 'outside' ? page.locator('#after') : toggle).toBeFocused()
    await toggle.press('Enter')
    await expect(products).toHaveAttribute('aria-expanded', String(independent))
    if (independent) await expect(alpha).toBeVisible()
    else await expect(alpha).toBeHidden()
    const history = await events(page)
    expect(history.filter(([type]) => type === 'mobile')).toEqual([['mobile', true], ['mobile', false], ['mobile', true]])
    expect(history.filter(([type]) => type === 'group')).toEqual([['group', 'products'], ['group', null]])
  })
}

for (const [method, target] of [
  ['controlled', 'Docs'], ['controlled', 'Products'], ['controlled', 'Alpha'],
  ['exposed', 'Docs'], ['exposed', 'Products'], ['exposed', 'Alpha'],
  ['handoff', 'Docs'], ['refuseClose', 'Alpha'],
]) {
  test(`inline NavMenu focus after application close: ${method} from ${target}`, async ({ page }) => {
    await mount(page, method === 'exposed' ? 'inline' : 'controlled&' + method)
    if (target === 'Alpha') await button(page, 'Products').press('Enter')
    const entry = target === 'Products' ? button(page, target) : link(page, target)
    await entry.focus()
    await page.evaluate(method => {
      if (method === 'controlled') window.menuAudit.mobile.value = false
      else window.menuAudit.close()
      if (method === 'handoff') document.querySelector('#after').focus()
    }, method)
    if (method === 'refuseClose') {
      await expect(entry).toBeFocused()
      await expect(button(page, 'Close menu')).toHaveAttribute('aria-expanded', 'true')
    } else {
      await expect(entry).toBeHidden()
      await expect(method === 'handoff' ? page.locator('#after') : button(page, 'Open menu')).toBeFocused()
    }
    const mobile = (await events(page)).filter(([type]) => type === 'mobile')
    expect(mobile).toEqual(method === 'controlled' ? [['mobile', true]] : [['mobile', true], ['mobile', false]])
  })
}
