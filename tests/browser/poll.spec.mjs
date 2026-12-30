import {test,expect} from './coverage-fixture.mjs';
test('Vue poll preserves controlled voting and focuses exact results',async({page})=>{
  await page.goto('/tests/browser/poll.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.emulateMedia({reducedMotion:'reduce'});
  const one=page.getByRole('button',{name:'One',exact:true});await one.focus();
  const read=()=>page.evaluate(()=>({selected:window.api.selected.value,events:window.api.events}));
  await page.evaluate(()=>window.api.pending.value=true);
  await expect(one).toHaveAttribute('aria-disabled','true');
  await expect(one).toBeFocused();
  expect(await one.evaluate(button=>button.disabled)).toBe(false);
  await expect(page.getByRole('status')).toBeVisible();
  await page.keyboard.press('Enter');
  const rect=await one.boundingBox();
  expect(rect?.width).toBeGreaterThan(0);expect(rect?.height).toBeGreaterThan(0);
  const point={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
  expect(await one.evaluate((button,p)=>button.contains(document.elementFromPoint(p.x,p.y)),point)).toBe(true);
  await page.mouse.click(point.x,point.y);
  expect(await read()).toEqual({selected:null,events:[]});
  await page.evaluate(()=>window.api.pending.value=false);
  await expect(one).not.toHaveAttribute('aria-disabled');
  const disabled=page.getByRole('button',{name:'Three',exact:true});
  await expect(disabled).toBeDisabled();
  await disabled.evaluate(button=>button.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));
  expect(await read()).toEqual({selected:null,events:[]});
  await one.focus();await page.keyboard.press('Enter');
  const events=[['change','one'],['vote','one',{id:'one',label:'One',votes:1}]];
  expect(await read()).toEqual({selected:null,events});await expect(one).toBeFocused();
  const original=await one.elementHandle();
  try{
   await page.evaluate(()=>window.api.selected.value='one');const results=page.getByRole('group',{name:'Results',exact:true});
   await expect(results).toBeFocused();await expect(results.locator('.palm-ui-poll__percent')).toHaveText(['34%','33%','33%']);
   await expect(results.locator('[data-selected]')).toHaveCount(1);
   await expect(results.locator('[data-selected] .palm-ui-poll__label')).toHaveText('One');
   await expect(results.locator('.palm-ui-poll__footer strong')).toHaveText('3');
   const bars=()=>results.getByRole('listitem').evaluateAll(rows=>rows.map(row=>{
    const bar=row.querySelector('.palm-ui-poll__bar'),innerWidth=row.clientWidth;
    return innerWidth>0&&bar?bar.getBoundingClientRect().width/innerWidth:null;
   }));
   const verifyShares=async(expected)=>{
    await expect.poll(async()=>{
     const actual=await bars();
     return actual.length===expected.length&&actual.every((value,i)=>value!==null&&Math.abs(value-expected[i])<=0.002);
    }).toBe(true);
   };
   await verifyShares([1/3,1/3,1/3]);
   await page.evaluate(()=>window.api.setVotes([2,6,0]));
   await expect(results.locator('.palm-ui-poll__percent')).toHaveText(['25%','75%','0%']);
   await expect(results.locator('.palm-ui-poll__footer strong')).toHaveText('8');
   await verifyShares([0.25,0.75,0]);
   await expect(results).toBeFocused();
   await expect(results.locator('[data-selected] .palm-ui-poll__label')).toHaveText('One');
   await page.evaluate(()=>window.api.setVotes([0,0,0]));
   await expect(results.locator('.palm-ui-poll__percent')).toHaveText(['0%','0%','0%']);
   await expect(results.locator('.palm-ui-poll__footer strong')).toHaveText('0');
   await verifyShares([0,0,0]);
   await expect(results.locator('button')).toHaveCount(0);
   expect(await original.evaluate(button=>button.isConnected)).toBe(false);
   expect(await read()).toEqual({selected:'one',events});
   await page.evaluate(()=>window.api.selected.value=null);
   await expect(one).toBeFocused();
   expect(await one.evaluate((button,retired)=>button!==retired,original)).toBe(true);
   const two=page.getByRole('button',{name:'Two',exact:true});await two.focus();await page.keyboard.press('Space');
   expect(await read()).toEqual({selected:null,events:[...events,['change','two'],['vote','two',{id:'two',label:'Two',votes:0}]]});
  }finally{await original.dispose();}
});

for (const activation of ['Enter', 'Space', 'mouse']) {
 test(`Vue poll suppresses both vote events after a canceled ${activation} click`, async ({page}) => {
  await page.goto('/tests/browser/poll.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => {
   api.accept.value = true;
   document.getElementById('app').addEventListener('click', event => {
    event.preventDefault();
    api.canceledClick = {trusted:event.isTrusted, canceled:event.defaultPrevented};
   }, {capture:true, once:true});
  });
  const one = page.getByRole('button', {name:'One', exact:true});
  const results = page.getByRole('group', {name:'Results', exact:true});
  const read = () => page.evaluate(() => ({selected:api.selected.value, events:api.events}));
  await one.focus();
  const activate = () => activation === 'mouse' ? one.click() : page.keyboard.press(activation);
  await activate();
  expect(await page.evaluate(() => api.canceledClick)).toEqual({trusted:true, canceled:true});
  expect(await read()).toEqual({selected:null, events:[]});
  await expect(one).toBeFocused();
  await expect(results).toHaveCount(0);

  await activate();
  expect(await read()).toEqual({selected:'one', events:[['change','one'], ['vote','one',{id:'one', label:'One', votes:1}]]});
  await expect(results).toBeFocused();
  await expect(results.locator('[data-selected] .palm-ui-poll__label')).toHaveText('One');
 });
}
