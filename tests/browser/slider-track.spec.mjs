import { test, expect } from './coverage-fixture.mjs'

async function open(page, options) {
  await page.goto('/tests/browser/slider-track.html')
  await page.evaluate(options => startSlider(options), options)
}

for (const dir of ['ltr', 'rtl']) for (const orientation of ['horizontal', 'vertical']) {
  const vertical = orientation === 'vertical'
  test('track honors the visible knob and axis direction ' + orientation + ' ' + dir, async ({ page }) => {
    const initial = vertical ? [46, 54] : [47, 53]
    await open(page, { initial, dir, orientation })
    const min = page.getByRole('slider', { name: 'Minimum' })
    await min.evaluate((el, dir) => { el.dir = dir }, dir === 'ltr' ? 'rtl' : 'ltr')
    const box = await page.locator('.palm-ui-slider-track__knob').first().boundingBox()
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + (vertical ? 0 : dir === 'rtl' ? 24 : -24), y + (vertical ? 24 : 0))
    await page.mouse.up()
    const [range, inputs, commits] = await page.evaluate(() => slider.read())
    expect(range[0]).toBeLessThan(initial[0])
    expect(range[1]).toBe(initial[1])
    expect(inputs).toEqual([range])
    expect(commits).toEqual([range])
    await expect(min).toBeFocused()
    const before = await min.boundingBox()
    await min.press(vertical ? 'ArrowUp' : 'ArrowRight')
    const after = await min.boundingBox()
    if (vertical) expect(after.y).toBeLessThan(before.y)
    else expect(after.x).toBeGreaterThan(before.x)
  })

  test('track lays out reactive marks and close values ' + orientation + ' ' + dir, async ({ page }) => {
    await open(page, { initial: [46, 54], dir, orientation, showValue: 'always' })
    const clear = selector => page.locator(selector).evaluateAll(nodes => {
      const boxes = nodes.map(node => node.getBoundingClientRect())
      const header = document.querySelector('.palm-ui-slider-track__header').getBoundingClientRect()
      return boxes.length > 1 && boxes.every((box, i) => box.height > 0 && box.top >= header.bottom
        && nodes[i].clientWidth >= nodes[i].scrollWidth - 1
        && boxes.slice(i + 1).every(b => b.top >= box.bottom || b.bottom <= box.top || b.right <= box.left || b.left >= box.right))
    })
    await expect.poll(() => clear('.palm-ui-slider-track__bubble')).toBe(true)
    await page.evaluate(() => slider.set([49, 50], { formatValue: value => value + ' units' }))
    await expect.poll(() => clear('.palm-ui-slider-track__bubble')).toBe(true)
    await page.evaluate(() => slider.set(10, { showValue: 'auto', marks: [48, 50, 52], showMarkLabels: true }))
    const marks = '.palm-ui-slider-track__mark-label'
    await expect.poll(() => clear(marks)).toBe(true)
    for (const [i, value] of [48, 50, 52].entries()) {
      const box = await page.locator(marks).nth(i).boundingBox()
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      expect(await page.evaluate(() => slider.read()[0])).toBe(value)
    }
    await page.evaluate(() => {
      document.querySelector('form').style.width = '180px'
      document.documentElement.style.fontSize = '32px'
      return slider.set(10, { marks: ['Very low', 'Low', 'Medium', 'High', 'Very high'].map((label, i) => ({ label, value: i * 25 })) })
    })
    await expect.poll(() => clear(marks)).toBe(true)
    await page.evaluate(() => slider.unmount())
    await expect(page.locator('.palm-ui-slider-track')).toHaveCount(0)
  })
}

test.describe('native touch', () => {
  test.use({ hasTouch: true })
  test('a stationary touch leaves the model alone and a drag commits once on release', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP touch input')
    await open(page, { initial: [25, 75], dir: 'ltr' })
    const box = await page.locator('.palm-ui-slider-track__knob').first().boundingBox()
    const rail = await page.locator('.palm-ui-slider-track__rail').boundingBox()
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const session = await page.context().newCDPSession(page)
    const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const read = () => page.evaluate(() => slider.read())
    await send('touchStart', point)
    expect(await read()).toEqual([[25, 75], [], []])
    await send('touchEnd')
    expect(await read()).toEqual([[25, 75], [], []])
    await send('touchStart', point)
    await send('touchMove', { ...point, x: point.x - rail.width * .1 })
    await expect.poll(read).toEqual([[15, 75], [[15, 75]], []])
    await send('touchEnd')
    await expect.poll(read).toEqual([[15, 75], [[15, 75]], [[15, 75]]])
  })
})
