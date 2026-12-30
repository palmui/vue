import {test, expect} from './coverage-fixture.mjs'
import {createSSRApp, h} from 'vue'
import {renderToString} from 'vue/server-renderer'
import {TreeView} from '@palmui/vue-navigation'

const props = {
  label: 'Trees', selectionMode: 'single', selectedKeys: ['a-label'], defaultExpandedKeys: ['a'],
  items: [{id: 'a', label: 'Parent', description: 'Branch', children: [
    {id: 'a-label', label: 'One', description: 'First child'},
    {id: 'a-description', label: 'Two', description: 'Second child'},
  ]}],
}

for (const mode of ['document', 'open', 'closed']) {
  test('TreeView retains server rows and accessible references in ' + mode, async ({page}) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (/\b(hydration|mismatch)\b/i.test(message.text())) errors.push(message.text()) })
    const markup = await renderToString(createSSRApp({render: () => h(TreeView, props)}))
    await page.goto('/tests/browser/tree-hydration.html')
    const {before, after} = await page.evaluate(data => hydrateTree(data), {mode, props, markup})
    expect(before).toMatchObject({
      unique: true, same: true, selection: ['false', 'true', 'false'],
      labels: [['Parent', 'Branch'], ['One', 'First child'], ['Two', 'Second child']],
      updates: [], activations: [], warnings: [], focus: -1,
    })
    expect(before.ids).toHaveLength(9)
    expect(after).toEqual(before)
    await page.evaluate(() => treeHydration.focus())
    await page.keyboard.press('ArrowDown')
    const read = () => page.evaluate(() => treeHydration.read())
    await expect.poll(read).toEqual({...before, focus: 2})
    await page.keyboard.press('Enter')
    await expect.poll(read).toEqual({
      ...before, selection: ['false', 'false', 'true'], focus: 2,
      updates: [['a-description']], activations: ['a-description'],
    })
    expect(await page.evaluate(() => treeHydration.unmount())).toBe(true)
    expect(errors).toEqual([])
  })
}
