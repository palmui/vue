import {test, expect} from './coverage-fixture.mjs'
import {createSSRApp, h} from 'vue'
import {renderToString} from 'vue/server-renderer'
import {ChoiceChips} from '@palmui/vue-choice'

const read = page => page.evaluate(() => readChoice())

for (const shadow of [false, true]) {
  for (const action of ['accept', 'reject', 'redirect', 'disable', 'remove', 'unmount']) {
    test('ChoiceChips arrow proposal ' + action + ' closed shadow=' + shadow, async ({page}) => {
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto('/tests/browser/choice-chips.html')
      await page.evaluate(([action, shadow]) => mountChoice(action, shadow, 'single'), [action, shadow])
      expect(await read(page)).toMatchObject({focus: 'Alpha', checked: ['true', 'false'], stops: [0, -1]})
      await page.keyboard.press('ArrowRight')
      const state = await read(page)
      expect(state.updates).toEqual(['b'])
      if (action === 'unmount') {
        expect(state.checked).toEqual([])
      } else {
        const accepted = action === 'accept' || action === 'redirect'
        expect(state.focus).toBe(action === 'redirect' ? 'Outside' : accepted ? 'Beta' : 'Alpha')
        expect(state.stops).toEqual(accepted ? [-1, 0] : [0, -1])
        expect(state.disabled).toEqual([false, action === 'disable'])
        expect(state.checked).toEqual(action === 'reject' ? ['true', 'false'] :
          action === 'remove' ? ['false', 'false'] : ['false', 'true'])
      }
      expect(errors).toEqual([])
    })
  }
}

for (const mode of ['single', 'multiple']) for (const cancel of [true, false]) {
  test('ChoiceChips pointer proposal ' + mode + ' canceled=' + cancel, async ({page}) => {
    await page.goto('/tests/browser/choice-chips.html')
    await page.evaluate(([cancel, mode]) => mountChoice(cancel ? 'cancel' : 'accept', false, mode), [cancel, mode])
    await page.getByRole(mode === 'single' ? 'radio' : 'button', {name: 'Beta'}).click()
    expect(await read(page)).toMatchObject({
      clicks: [[true, cancel]],
      updates: cancel ? [] : mode === 'single' ? ['b'] : [['a', 'b']],
      checked: cancel ? ['true', 'false'] : [mode === 'single' ? 'false' : 'true', 'true'],
    })
  })
}

test('hydrated ChoiceChips preserve server buttons and respect the parent focus decision', async ({page}) => {
  const markup = await renderToString(createSSRApp({render: () => h(ChoiceChips, {
    label: 'Letters', mode: 'single', modelValue: 'a',
    options: [{value: 'a', label: 'Alpha'}, {value: 'b', label: 'Beta'}],
  })}))
  await page.goto('/tests/browser/choice-chips.html')
  await page.evaluate(html => mountChoice('redirect', false, 'single', html), markup)
  expect(await read(page)).toMatchObject({retained: true, updates: [], warnings: [], focus: 'Alpha'})
  await page.keyboard.press('ArrowRight')
  expect(await read(page)).toMatchObject({
    retained: true, warnings: [], focus: 'Outside', checked: ['false', 'true'], stops: [-1, 0], updates: ['b'],
  })
})
