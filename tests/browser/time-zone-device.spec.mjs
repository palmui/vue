import { test, expect } from './coverage-fixture.mjs'

for (const [timezoneId, offset, locale, label, searchLabel] of [
  ['Europe/London', 'UTC+01:00', 'en', 'My time zone', 'Search time zones'],
  ['Asia/Kathmandu', 'UTC+05:45', 'ru', 'Мой часовой пояс', 'Найти часовой пояс'],
]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId })
    for (const groupBy of ['region', 'offset', 'none']) {
      test(`device zone is selected exactly once in ${groupBy} grouping`, async ({ page }) => {
        await page.goto(`/tests/browser/time-zone-device.html?locale=${locale}&groupBy=${groupBy}`)
        const combo = page.getByRole('combobox', { name: 'Zone' })
        const search = page.getByPlaceholder(searchLabel)
        const options = page.getByRole('listbox').getByRole('option')
        await combo.press('Enter')
        await search.fill(label)
        await expect(options).toHaveCount(1)
        await expect(options).toHaveAttribute('aria-selected', 'false')
        await options.click()
        await expect(combo).toBeFocused()
        await expect(combo).toContainText(offset)
        await combo.press('Enter')
        for (const query of [label, timezoneId]) {
          await search.fill(query)
          await expect(options).toHaveCount(1)
          await expect(options).toHaveAttribute('aria-selected', 'true')
          await expect(options).toContainText(offset)
        }
        await search.fill('')
        await expect(options).toHaveCount(3)
        await expect(page.getByRole('listbox').getByRole('option', { selected: true })).toHaveCount(1)
        await page.keyboard.press('Escape')
        await expect(combo).toBeFocused()
        expect(await page.evaluate(() => window.readZone())).toEqual({ value: timezoneId, updates: [timezoneId], fields: [timezoneId] })
      })
    }
  })
}
