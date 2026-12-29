import { test, expect } from './coverage-fixture.mjs'

const russian = { play: 'Пуск', pause: 'Пауза', progress: 'Прошло времени', counter: 'Слайд', controls: 'Управление' }
const defaults = { play: 'Play autoplay', pause: 'Pause autoplay', progress: 'Time elapsed on this slide', counter: 'Slide', controls: 'Carousel controls' }

async function mount(page, props) {
  await page.goto('/tests/browser/carousel-lifecycle.html')
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
  await page.evaluate(props => window.mountCarousel('document', props), props)
  await expect(page.locator('.carousel')).toBeVisible()
}

for (const labels of [undefined, { play: 'Start slideshow' }, { ...defaults, controls: 'Photo controls', pause: 'Stop slideshow' }]) {
  test('interval carousel replaces all labels on ' + (labels?.controls ? 'full' : labels ? 'partial' : 'omitted') + ' translation', async ({ page }) => {
    await mount(page, { autoplay: true, interval: 60000, loop: true, progress: 'bar', counter: true, labels: russian })
    const button = page.locator('.carousel__play-pause')
    const names = async expected => {
      await expect(button).toHaveAccessibleName(expected.play)
      await expect(page.locator('.carousel__controls')).toHaveAccessibleName(expected.controls)
      await expect(page.getByRole('progressbar')).toHaveAccessibleName(expected.progress)
      await expect(page.locator('.carousel__counter')).toHaveAttribute('aria-label', expected.counter + ' 2 / 2')
    }
    await page.locator('.carousel__arrow--next').click()
    await names(russian)
    await page.locator('.carousel__dot').last().focus()
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    const original = await button.elementHandle()
    await page.evaluate(labels => window.api.update({ labels }), labels)
    const expected = { ...defaults, ...labels }
    await names(expected)
    expect(await original.evaluate(el => el === document.activeElement)).toBe(true)
    await page.keyboard.press('Space')
    await expect(button).toHaveAccessibleName(expected.pause)
    await page.keyboard.press('Space')
    await names(expected)
    await page.evaluate(labels => window.api.update({ labels }), russian)
    await names(russian)
    await expect(page.locator('.palm-ui-carousel__title')).toHaveText('Beta')
  })
}

for (const indicator of ['dots', 'thumbnails']) {
  test('Vue keeps keyboard position after a label change with ' + indicator, async ({ page }) => {
    await mount(page, { indicator })
    const items = page.locator('.carousel__dot, .carousel__thumb')
    await items.first().focus()
    await page.keyboard.press('Tab')
    await expect(items.last()).toBeFocused()
    await page.evaluate(() => window.api.update({ label: 'Photos' }))
    await expect(page.locator('.carousel')).toHaveAccessibleName('Photos')
    await expect(items.last()).toBeFocused()
    await expect(page.locator('.palm-ui-carousel__title')).toHaveText('Alpha')
    await page.keyboard.press('Space')
    await expect(page.locator('.palm-ui-carousel__title')).toHaveText('Beta')
    await page.locator('.carousel').focus()
    await page.keyboard.press('Tab')
    await expect(page.locator('.carousel__arrow--prev')).toBeFocused()
    await page.evaluate(() => window.api.update({ slidesPerView: 2 }))
    await expect(page.locator('.carousel')).toBeFocused()
  })
}
