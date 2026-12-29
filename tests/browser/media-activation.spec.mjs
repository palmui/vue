import { test, expect } from './coverage-fixture.mjs'

async function mount(page, name, options) {
  const requests = []
  await page.route(/^https:\/\//, route => {
    if (route.request().resourceType() !== 'document') return route.abort()
    requests.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: '<p>Local frame</p>' })
  })
  await page.goto('/tests/browser/media-video.html')
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
  await page.evaluate(([name, options]) => mountVideo(name, options), [name, options])
  return requests
}

async function cancelOnce(button, input) {
  const activate = () => input === 'pointer' ? button.click() : button.press(input)
  await button.evaluate(el => {
    window.action = el
    el.parentElement.addEventListener('click', event => {
      event.preventDefault()
      window.canceled = event.isTrusted && event.defaultPrevented
    }, { capture: true, once: true })
  })
  await activate()
  expect(await button.page().evaluate(() => [window.canceled, action.isConnected, api.events]))
    .toEqual([true, true, []])
  return activate
}

const cover = 'button.palm-ui-video-embed__play'
const vimeo = 'https://vimeo.com/123456789'

for (const input of ['pointer', 'Enter']) {
  test('playlist respects a canceled ' + input + ' on another row', async ({ page }) => {
    const items = [{ id: 'a', title: 'Alpha', src: '/a.mp4' }, { id: 'b', title: 'Beta', src: '/b.mp4' }]
    await mount(page, 'playlist', { items })
    const current = page.locator('[aria-current=true]')
    await page.locator(cover).evaluate(el => { window.originalCover = el })
    const activate = await cancelOnce(page.getByRole('button', { name: 'Beta' }), input)
    await expect(current).toHaveText('Alpha')
    await expect(page.locator(cover)).toHaveAccessibleName('Play video: Alpha')
    expect(await page.locator(cover).evaluate(el => el === originalCover)).toBe(true)
    await activate()
    await expect(current).toHaveText('Beta')
    await expect(page.locator(cover)).toHaveAccessibleName('Play video: Beta')
    expect(await page.evaluate(() => api.events)).toEqual([['selection', 'b']])
  })

  for (const [provider, src] of [['vimeo', vimeo], ['youtube', 'https://youtu.be/jNQXAC9IVRw']]) {
    test(provider + ' cover respects a canceled ' + input, async ({ page }) => {
      const requests = await mount(page, 'embed', { src, title: 'Alpha', active: false })
      const activate = await cancelOnce(page.locator(cover), input)
      await expect(page.locator(cover)).toBeEnabled()
      expect(await page.evaluate(() => api.options.active)).toBe(false)
      await expect(page.locator('iframe')).toHaveCount(0)
      expect(requests).toEqual([])
      await activate()
      await expect.poll(() => requests.length).toBe(1)
      expect(await page.evaluate(() => api.options.active)).toBe(true)
      expect(await page.evaluate(() => api.events)).toEqual([['active', true], ['play', provider]])
      await page.evaluate(() => api.destroy())
      await expect(page.locator('iframe')).toHaveCount(0)
    })
  }

  for (const [variant, playback] of [['poster', 'inline'], ['poster', 'dialog'], ['publication', 'dialog']]) {
    test([variant, playback, 'respects a canceled', input].join(' '), async ({ page }) => {
      const requests = await mount(page, 'card', { src: vimeo, title: 'Alpha', variant, playback })
      const button = page.locator(variant === 'poster' ? 'button.palm-ui-video-card__trigger' : cover)
      const activate = await cancelOnce(button, input)
      await expect(button).toBeEnabled()
      await expect(page.locator('dialog[open], iframe')).toHaveCount(0)
      expect(requests).toEqual([])
      await activate()
      await expect(page.locator('iframe')).toHaveCount(1)
      await expect.poll(() => requests.length).toBe(1)
      if (playback === 'dialog') await expect(page.locator('dialog[open] iframe')).toBeVisible()
      else await expect(page.locator('dialog[open]')).toHaveCount(0)
      await page.evaluate(() => { api.destroy(); api.destroy() })
      await expect(page.locator('dialog, iframe')).toHaveCount(0)
    })
  }
}

for (const change of ['simultaneous', 'sequential', 'title', 'source only', 'explicit false']) {
  test('controlled embed update: ' + change, async ({ page }) => {
    const reset = change === 'source only' || change === 'explicit false'
    const requests = await mount(page, 'embed', { src: vimeo, title: 'Alpha', active: reset })
    if (reset) await expect.poll(() => requests.length).toBe(1)
    const src = 'https://vimeo.com/987654321'
    if (change === 'sequential') {
      await page.evaluate(src => api.update({ src }), src)
      await expect(page.locator(cover)).toBeEnabled()
      expect(requests).toEqual([])
    }
    await page.evaluate(({ change, src }) => {
      if (change === 'source only') api.update({ src })
      else if (change === 'explicit false') api.update({ src, active: false })
      else if (change === 'title') api.update({ title: 'New title', active: true })
      else api.update({ src, active: true })
    }, { change, src })
    expect(await page.evaluate(() => api.options.active)).toBe(!reset)
    expect(await page.evaluate(() => api.events)).toEqual(change === 'source only' ? [['active', false]] : [])
    await expect(page.locator('iframe')).toHaveCount(reset ? 0 : 1)
    if (reset) await expect(page.locator(cover)).toBeEnabled()
    if (change === 'title') await expect(page.locator('iframe')).toHaveAttribute('title', 'New title')
    await expect.poll(() => requests.length).toBe(1)
    expect(new URL(requests[0]).pathname).toBe(reset || change === 'title' ? '/video/123456789' : '/video/987654321')
  })
}

for (const variant of ['poster', 'default']) {
  test('focus follows the replaced ' + variant + ' action without stealing outside focus', async ({ page }) => {
    const requests = await mount(page, 'card', { src: vimeo, title: 'Alpha', variant, playback: 'inline' })
    await page.evaluate(() => {
      const before = document.createElement('button')
      const after = document.createElement('button')
      before.textContent = 'Before'
      after.textContent = 'After'
      api.host.before(before)
      api.host.after(after)
      before.focus()
    })
    await page.keyboard.press('Tab')
    const action = page.locator('#host button')
    await expect(action).toBeFocused()
    await action.evaluate(button => { window.original = button; api.update({ description: 'Updated' }) })
    expect(await page.evaluate(() => document.activeElement === original)).toBe(true)
    await page.evaluate(variant => api.update({ variant }), variant === 'poster' ? 'default' : 'poster')
    expect(await page.evaluate(() => original.isConnected)).toBe(false)
    await expect(action).toBeFocused()
    await expect(action).toBeEnabled()
    await expect(action).toBeVisible()
    await page.keyboard.press('Tab')
    const after = page.getByRole('button', { name: 'After' })
    await expect(after).toBeFocused()
    await page.evaluate(variant => api.update({ variant }), variant)
    await expect(after).toBeFocused()
    expect(await page.evaluate(() => api.events)).toEqual([])
    expect(requests).toEqual([])
  })
}
