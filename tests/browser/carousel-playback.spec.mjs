import { test, expect } from './coverage-fixture.mjs'

const play = page => page.locator('.carousel__play-pause')
const caption = page => page.locator('.palm-ui-carousel__caption')
const title = page => page.locator('.palm-ui-carousel__title')
const update = (page, patch) => page.evaluate(patch => window.playback.update(patch), patch)

async function mount(page, mode, options = {}, reduced = false) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
  await page.clock.install({ time: new Date('2026-01-03T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-03T12:00:05Z'))
  await page.mouse.move(850, 100)
  await page.goto('/tests/browser/carousel-lifecycle.html')
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
  await page.evaluate(props => {
    const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/%3E'
    const items = ['Alpha', 'Beta', 'Gamma'].map(title => ({ title, id: title[0].toLowerCase(), src, alt: title[0] }))
    window.mountCarousel('document', { ...props, items })
    window.playback = window.api
    window.playback.items = items
  }, {
    autoplay: true, autoplayMode: mode, loop: true, interval: 500, scrollSpeed: 80,
    transitionDuration: 0, arrows: 'always', pauseOnHover: false, pauseOnFocus: false, ...options,
  })
  await expect(title(page)).toHaveText('Alpha')
  await expect(play(page)).toBeVisible()
  await page.clock.runFor(64)
}

async function rebuild(page) {
  const button = await play(page).elementHandle()
  await page.evaluate(() => {
    const items = window.playback.items
    return window.playback.update({ items: [...items, { ...items[0], id: 'd', title: 'Delta', alt: 'D' }] })
  })
  await expect.poll(() => button.evaluate(el => el.isConnected)).toBe(false)
  await button.dispose()
  await expect(play(page)).toBeVisible()
  await page.clock.runFor(64)
}

async function movement(page, mode, moving) {
  if (mode === 'interval') {
    const first = await title(page).textContent()
    await page.clock.runFor(550)
    if (moving) await expect(title(page)).not.toHaveText(first)
    else await expect(title(page)).toHaveText(first)
  } else {
    // Loop mode may keep the track stationary and translate individual slides.
    const positions = () => page.locator('.carousel__slide').evaluateAll(slides => slides.map(s => s.getBoundingClientRect().left))
    const before = await positions()
    await page.clock.runFor(240)
    const after = await positions()
    expect(before.length).toBeGreaterThan(1)
    expect(after.length).toBe(before.length)
    const delta = Math.max(...before.map((x, i) => Math.abs(after[i] - x)))
    if (moving) expect(delta).toBeGreaterThan(4)
    else expect(delta).toBeLessThan(0.5)
  }
}

async function hit(page, target) {
  await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const point = await target.evaluate(el => {
    const rect = el.getBoundingClientRect()
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2
    return { x, y, owned: el.contains(document.elementFromPoint(x, y)) }
  })
  expect(point.owned).toBe(true)
  await page.mouse.click(point.x, point.y)
}

for (const mode of ['interval', 'continuous']) {
  for (const reason of ['pause', 'interaction', 'navigate']) {
    test(mode + ' preserves a stop after ' + reason + ' through a required rebuild', async ({ page }) => {
      await mount(page, mode, { pauseOnInteraction: reason !== 'pause' })
      await movement(page, mode, true)
      if (reason === 'pause') await hit(page, play(page))
      if (reason === 'interaction') await hit(page, page.locator('.carousel__viewport'))
      if (reason === 'navigate') await hit(page, page.locator('.carousel__arrow--next'))
      await expect(play(page)).toHaveAccessibleName(/^Play /)
      await update(page, { arrowPosition: 'top-right' })
      await page.clock.runFor(96)
      await movement(page, mode, false)
      const selected = await title(page).textContent()
      await rebuild(page)
      await expect(title(page)).toHaveText(selected)
      await expect(play(page)).toHaveAccessibleName(/^Play /)
      await expect(caption(page)).toHaveAttribute('aria-live', 'polite')
      await movement(page, mode, false)
      await hit(page, play(page))
      await expect(caption(page)).toHaveAttribute('aria-live', 'off')
      await movement(page, mode, true)
    })
  }
  for (const reason of ['hover', 'focus']) {
    test(mode + ' keeps a temporary ' + reason + ' suspension reversible across rebuild', async ({ page }) => {
      await mount(page, mode, { pauseOnHover: reason === 'hover', pauseOnFocus: reason === 'focus' })
      if (reason === 'hover') await page.mouse.move(200, 125)
      else await page.locator('.carousel__arrow--next').focus()
      await page.clock.runFor(64)
      await movement(page, mode, false)
      await rebuild(page)
      // The browser retargets a stationary pointer on its own rendering clock.
      if (reason === 'hover') await expect.poll(() => page.locator('.carousel').evaluate(el => el.matches(':hover'))).toBe(true)
      await expect(play(page)).toHaveAccessibleName(/^Pause /)
      await movement(page, mode, false)
      if (reason === 'hover') {
        // Leave from the new hit target, not a detached slide cached by WebKit.
        await page.mouse.move(205, 125)
        await page.mouse.move(850, 100, { steps: 4 })
        await expect.poll(() => page.locator('.carousel').evaluate(el => el.matches(':hover'))).toBe(false)
      } else await page.evaluate(() => document.activeElement.blur())
      await movement(page, mode, true)
    })
  }
  test(mode + ' can start afresh when autoplay is disabled and enabled again', async ({ page }) => {
    await mount(page, mode)
    await hit(page, play(page))
    await update(page, { autoplay: false })
    await expect(play(page)).toBeHidden()
    await update(page, { autoplay: true })
    await expect(play(page)).toHaveAccessibleName(/^Pause /)
    await movement(page, mode, true)
  })
}

async function preference(page, reducedMotion) {
  await page.evaluate(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    window.motionChange = new Promise(resolve => media.addEventListener('change', () => resolve(media.matches), { once: true }))
  })
  await page.emulateMedia({ reducedMotion })
  expect(await page.evaluate(() => window.motionChange)).toBe(reducedMotion === 'reduce')
}

for (const intent of ['running', 'paused', 'initially reduced']) {
  test('interval honors motion changes before the first deadline, ' + intent, async ({ page }) => {
    await mount(page, 'interval', {}, intent === 'initially reduced')
    if (intent === 'paused') await hit(page, play(page))
    if (intent !== 'initially reduced') await preference(page, 'reduce')
    await page.clock.runFor(610)
    await expect(title(page)).toHaveText('Alpha')
    await expect(play(page)).toHaveAccessibleName('Play autoplay')
    await expect(caption(page)).toHaveAttribute('aria-live', 'polite')
    await rebuild(page)
    await movement(page, 'interval', false)
    await preference(page, 'no-preference')
    await movement(page, 'interval', intent !== 'paused')
    await page.evaluate(() => window.playback.destroy())
    await preference(page, 'reduce')
    await preference(page, 'no-preference')
    await page.clock.runFor(650)
    await expect(caption(page)).toHaveCount(0)
  })
}

for (const input of ['Enter', 'pointer']) {
  for (const paused of [false, true]) {
    test('continuous veto from ' + input + ' respects ' + (paused ? 'pause' : 'playback'), async ({ page }) => {
      await mount(page, 'continuous')
      const button = play(page)
      if (paused) await hit(page, button)
      await movement(page, 'continuous', !paused)
      const activate = () => input === 'pointer' ? hit(page, button) : button.press('Enter')
      await button.evaluate(el => el.addEventListener('click', event => {
        event.preventDefault()
        window.veto = [event.isTrusted, event.defaultPrevented]
      }, { capture: true, once: true }))
      await activate()
      expect(await page.evaluate(() => window.veto)).toEqual([true, true])
      await expect(caption(page)).toHaveAttribute('aria-live', paused ? 'polite' : 'off')
      await expect(button).toHaveAccessibleName(paused ? /^Play / : /^Pause /)
      await movement(page, 'continuous', !paused)
      await activate()
      await expect(caption(page)).toHaveAttribute('aria-live', paused ? 'off' : 'polite')
      await movement(page, 'continuous', paused)
    })
  }
}

for (const hold of ['none', 'hover', 'focus', 'user pause']) {
  test('interval motion preference changes on the mounted player with ' + hold, async ({ page }) => {
    await mount(page, 'interval', { pauseOnHover: hold === 'hover', pauseOnFocus: hold === 'focus' })
    if (hold === 'user pause') await hit(page, play(page))
    await page.clock.runFor(190)
    await preference(page, 'reduce')
    await movement(page, 'interval', false)
    if (hold === 'hover') await page.mouse.move(200, 125)
    if (hold === 'focus') await page.locator('.carousel__arrow--next').focus()
    await preference(page, 'no-preference')
    if (hold === 'hover' || hold === 'focus') {
      await movement(page, 'interval', false)
      if (hold === 'hover') await page.mouse.move(850, 100)
      else {
        await page.keyboard.press('Tab')
        await expect(page.locator('.carousel :focus')).toHaveCount(1)
        await movement(page, 'interval', false)
        await page.evaluate(() => document.activeElement.blur())
      }
    }
    await movement(page, 'interval', hold !== 'user pause')
    if (hold === 'user pause') {
      await hit(page, play(page))
      await movement(page, 'interval', true)
    }
  })
}
