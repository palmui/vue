import {test,expect} from './coverage-fixture.mjs';
import { activate } from './activation.mjs'
test('Vue SwapPanel preserves keyed field values and focus after external reorder',async({page})=>{
  await page.goto('/tests/browser/swap.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const first=page.getByRole('textbox',{name:'First'}),second=page.getByRole('textbox',{name:'Second'}),button=page.getByRole('button',{name:'Swap'});
  const order=()=>page.getByRole('textbox').evaluateAll(fields=>fields.map(field=>field.labels[0].textContent.trim()));
  const geometry=()=>page.evaluate(()=>{
    const fields=[...document.querySelectorAll('#app input')];
    const byName=Object.fromEntries(fields.map(field=>[field.labels[0].textContent.trim(),field.getBoundingClientRect()]));
    return byName.First.bottom<=byName.Second.top?'first':byName.Second.bottom<=byName.First.top?'second':'overlap';
  });
  await expect.poll(order).toEqual(['First','Second']);
  await expect.poll(geometry).toBe('first');
  await first.fill('123');await second.fill('234');await second.focus();
  const originalFirst=await first.elementHandle(),originalSecond=await second.elementHandle();
  try{
    await page.evaluate(()=>window.api.swapped.value=true);
    await expect.poll(order).toEqual(['Second','First']);
    await expect.poll(geometry).toBe('second');
    await expect(second).toBeFocused();await expect(second).toHaveValue('234');await expect(first).toHaveValue('123');
    expect(await first.evaluate((node,initial)=>node===initial,originalFirst)).toBe(true);
    expect(await second.evaluate((node,initial)=>node===initial,originalSecond)).toBe(true);
    expect(await page.evaluate(()=>window.api.events)).toEqual([]);
    await expect(button).toHaveAttribute('aria-pressed','true');await button.focus();await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed','false');await expect(button).toBeFocused();
    await expect.poll(order).toEqual(['First','Second']);
    await expect.poll(geometry).toBe('first');
    await expect(first).toHaveValue('123');await expect(second).toHaveValue('234');
    expect(await first.evaluate((node,initial)=>node===initial,originalFirst)).toBe(true);
    expect(await second.evaluate((node,initial)=>node===initial,originalSecond)).toBe(true);
    expect(await page.evaluate(()=>({swapped:window.api.swapped.value,events:window.api.events}))).toEqual({swapped:false,events:[false]});
  }finally{await originalFirst.dispose();await originalSecond.dispose();}
});


for (const method of ['pointer', 'Enter', 'Space']) {
  for (const swapped of [false, true]) {
    test(`SwapPanel respects a canceled ${method} click, swapped=${swapped}`, async ({ page }) => {
      await page.goto('/tests/browser/swap.html')
      await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
      await page.evaluate(value => { window.api.swapped.value = value }, swapped)
      const button = page.getByRole('button', { name: 'Swap' })
      const check = async (value, events) => {
        await expect(button).toHaveAttribute('aria-pressed', String(value))
        const fields = page.getByRole('textbox')
        await expect(fields.nth(0)).toHaveAccessibleName(value ? 'Second' : 'First')
        await expect(fields.nth(1)).toHaveAccessibleName(value ? 'First' : 'Second')
        expect(await page.evaluate(() => window.api.events)).toEqual(events)
      }
      await check(swapped, [])
      await activate(button, method, true)
      await check(swapped, [])
      await activate(button, method)
      await check(!swapped, [!swapped])
    })
  }
}

for (const interrupt of ['preference', 'prop']) {
  test(`SwapPanel finishes in-flight movement when disabled by ${interrupt}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/tests/browser/swap.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
    const button = page.getByRole('button', { name: 'Swap' })
    const rows = page.locator('.palm-ui-swap-panel__row')
    await page.evaluate(() => {
      const panel = document.querySelector('.palm-ui-swap-panel')
      panel.style.setProperty('--palm-motion-duration-normal', '5s')
      panel.style.setProperty('--palm-motion-easing-standard', 'linear')
      window.api.animate.value = true
      window.api.pulse = panel.querySelector('input').animate([{ opacity: 1 }, { opacity: 0.8 }], { duration: 1000, iterations: Infinity })
    })
    const positions = () => rows.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top))
    const initial = await positions()
    expect(initial[1]).toBeGreaterThan(initial[0])
    const moving = () => rows.evaluateAll(nodes => nodes.filter(node =>
      node.getAnimations().some(animation => animation.transitionProperty === 'transform' && animation.playState === 'running')
    ).length)
    await button.press('Space')
    await expect.poll(moving).toBe(2)
    for (const disabled of [true, false]) {
      if (interrupt === 'prop') await page.evaluate(value => { window.api.animate.value = value }, !disabled)
      else await page.emulateMedia({ reducedMotion: disabled ? 'reduce' : 'no-preference' })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      expect(await moving()).toBe(0)
      expect(await positions()).toEqual(initial)
      await expect(page.getByRole('textbox').first()).toHaveAccessibleName('Second')
      await expect(button).toBeFocused()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(await page.evaluate(() => [window.api.events, window.api.pulse.playState])).toEqual([[true], 'running'])
    }
    await button.press('Space')
    await expect.poll(moving).toBe(2)
    expect(await page.evaluate(() => window.api.events)).toEqual([true, false])
  })
}
