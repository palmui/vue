import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/selection.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('native inputs preserve form data, accessibility and accepted/rejected controlled edits', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Checkbox' });
  const toggle = page.getByRole('switch', { name: 'Switch' });
  const a = page.getByRole('radio', { name: 'A', exact: true });
  const b = page.getByRole('radio', { name: 'B', exact: true });
  await expect(toggle).toHaveAttribute('id', 'switch-input');
  await expect(toggle).toHaveAttribute('aria-describedby', 'hint');
  await expect(page.locator('.switch-wrapper')).toHaveClass(/palm-ui-switch/);
  await expect(a).toBeChecked();
  const read=()=>page.evaluate(()=>({values:window.api.values(),changes:window.api.changes,form:window.api.form('form-a')}));
  expect(await read()).toEqual({values:{checkbox:false,switch:false,radio:'a'},changes:[],form:{radio:'a'}});
  await page.evaluate(() => window.api.accept(false));
  await box.click(); await toggle.click(); await b.click();
  await expect(box).not.toBeChecked();
  await expect(toggle).not.toBeChecked();
  await expect(a).toBeChecked();
  await expect(b).not.toBeChecked();
  const rejected=[['checkbox',true],['switch',true],['radio','b']];
  expect(await read()).toEqual({values:{checkbox:false,switch:false,radio:'a'},changes:rejected,form:{radio:'a'}});
  await page.evaluate(() => window.api.accept(true));
  await box.click(); await toggle.click(); await b.click();
  await expect(box).toBeChecked();
  await expect(toggle).toBeChecked();
  await expect(b).toBeChecked();
  expect(await read()).toEqual({values:{checkbox:true,switch:true,radio:'b'},changes:[...rejected,...rejected],form:{checkbox:'yes',switch:'on',radio:'b'}});
  await expect(a).not.toBeChecked();
  await expect(page.getByRole('radio',{name:'C',exact:true})).not.toBeChecked();
});

test('native form reset follows changed external owner and respects canceled and rejected resets', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Checkbox' });
  const toggle = page.getByRole('switch', { name: 'Switch' });
  const a = page.getByRole('radio', { name: 'A', exact: true });
  const b = page.getByRole('radio', { name: 'B', exact: true });
  await box.click(); await toggle.click(); await b.click();
  const controls=await page.locator('#app input').evaluateAll(nodes=>nodes.length);
  expect(controls).toBe(5);
  const original=await page.locator('#app').evaluateHandle(root=>[...root.querySelectorAll('input')]);
  try{
  const read=()=>page.evaluate(()=>({values:window.api.values(),a:window.api.form('form-a'),b:window.api.form('form-b'),changes:window.api.changes}));
  const filled={checkbox:true,switch:true,radio:'b'};
  const submitted={checkbox:'yes',switch:'on',radio:'b'};
  const changed=[['checkbox',true],['switch',true],['radio','b']];
  expect(await read()).toEqual({values:filled,a:submitted,b:{},changes:changed});
  await page.evaluate(() => window.api.cancelReset(true));
  await page.getByRole('button', { name: 'Reset A' }).click();
  await expect(box).toBeChecked(); await expect(toggle).toBeChecked(); await expect(b).toBeChecked();
  expect(await read()).toEqual({values:filled,a:submitted,b:{},changes:changed});
  await page.evaluate(() => window.api.cancelReset(false));
  await page.evaluate(() => window.api.accept(false));
  await page.getByRole('button', { name: 'Reset A' }).click();
  await expect(box).toBeChecked(); await expect(toggle).toBeChecked(); await expect(b).toBeChecked();
  const rejected=await read();
  expect(rejected.values).toEqual(filled);expect(rejected.a).toEqual(submitted);
  expect(rejected.changes.slice(changed.length).sort()).toEqual([['checkbox',false],['radio','a'],['switch',false]].sort());
  await page.evaluate(async () => { window.api.accept(true); await window.api.owner('form-b'); });
  expect(await page.locator('#app').evaluate((root,nodes)=>[...root.querySelectorAll('input')].every((node,i)=>node===nodes[i]&&node.form?.id==='form-b'),original)).toBe(true);
  expect(await read()).toEqual({values:filled,a:{},b:submitted,changes:rejected.changes});
  await page.getByRole('button', { name: 'Reset A' }).click();
  await expect(box).toBeChecked(); await expect(toggle).toBeChecked(); await expect(b).toBeChecked();
  expect(await read()).toEqual({values:filled,a:{},b:submitted,changes:rejected.changes});
  await page.getByRole('button', { name: 'Reset B' }).click();
  await expect(box).not.toBeChecked(); await expect(toggle).not.toBeChecked(); await expect(a).toBeChecked();
  expect(await page.evaluate(() => window.api.values())).toEqual({ checkbox: false, switch: false, radio: 'a' });
  const reset=await read();
  expect(reset.a).toEqual({});expect(reset.b).toEqual({radio:'a'});
  expect(reset.changes.slice(rejected.changes.length).sort()).toEqual([['checkbox',false],['radio','a'],['switch',false]].sort());
  await page.evaluate(()=>window.api.destroy());
  expect(await original.evaluate(nodes=>nodes.every(node=>!node.isConnected))).toBe(true);
  }finally{await original.dispose();}
});

test('both checkbox variants preserve native mixed state and accessibility style overrides', async ({ page }) => {
  const box = page.getByRole('checkbox', { name: 'Checkbox' });
  await page.evaluate(() => window.api.mixed(true));
  await expect(box).toHaveJSProperty('indeterminate', true);
  await page.evaluate(() => window.api.accept(false));
  await box.click();
  await expect(box).toHaveJSProperty('indeterminate', true);
  await expect(box).not.toBeChecked();
  await page.evaluate(() => window.api.variant('bounce'));
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  const cover = page.locator('.palm-ui-checkbox__cover');
  await expect(cover).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('.palm-ui-checkbox__mixed')).toHaveCSS('opacity', '1');
  await page.evaluate(() => window.api.mixed(false));
  await expect(box).toHaveJSProperty('indeterminate', false);
  await page.evaluate(() => window.api.accept(true));
  await box.click();
  await expect(box).toBeChecked();
  await expect(page.locator('.palm-ui-checkbox__tick')).toHaveCSS('animation-name', 'none');
});
