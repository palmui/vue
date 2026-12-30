import { test, expect } from './coverage-fixture.mjs';

for (const mode of ['document', 'open', 'closed']) {
 test(`Vue selection controls follow a Teleport between ${mode} form owners`, async ({page}) => {
  await page.goto('/tests/browser/selection-teleport.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(async mode => { await mountSelection(mode); await selection.move(); }, mode);
  const read = () => page.evaluate(async () => {
   await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
   return selection.read();
  });
  const click = async id => {
   const {x, y} = await page.evaluate(id => selection.point(id), id);
   await page.mouse.click(x, y);
  };
  const initial = {
   retained:true, checked:[true, false, false, false], models:{radio:'a', checkbox:false, switch:false},
   changes:[], resets:[], before:[], after:[['radio', 'a']],
  };
  expect(await read()).toEqual(initial);
  await click('radio-b');
  expect.soft(await read()).toEqual({...initial, changes:[['radio', 'b']]});

  await page.evaluate(() => selection.accept());
  await click('radio-b');
  await click('checkbox');
  await click('switch');
  const edited = {
   ...initial, checked:[false, true, true, true], models:{radio:'b', checkbox:true, switch:true},
   changes:[['radio', 'b'], ['radio', 'b'], ['checkbox', true], ['switch', true]],
   after:[['radio', 'b'], ['checkbox', 'yes'], ['switch', 'on']],
  };
  expect(await read()).toEqual(edited);
  await click('reset-source');
  expect(await read()).toEqual({...edited, resets:[['source', true]]});
  await click('reset-destination');
  const reset = await read();
  expect({...reset, changes:reset.changes.slice(0, 4)}).toEqual({
   ...initial, changes:edited.changes, resets:[['source', true], ['destination', true]],
  });
  expect(reset.changes.slice(4).sort()).toEqual([['checkbox', false], ['radio', 'a'], ['switch', false]]);
 });
}
