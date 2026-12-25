import {test,expect} from './coverage-fixture.mjs';

test('narrow Vue Email suggestions reveal the distinguishing domain suffix',async({page})=>{
  await page.setViewportSize({width:320,height:700});await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/tests/browser/email-long-domains.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const input=page.getByRole('combobox'),list=page.getByRole('listbox'),domains=await page.evaluate(()=>api.domains);
  await input.focus();await page.keyboard.type('pat@dep');await expect(list).toBeVisible();
  for(const domain of domains){
    const option=list.getByRole('option',{name:'pat@'+domain,exact:true}),suffix=domain.split('.').at(-1);
    await expect.poll(()=>option.evaluate((el,suffix)=>{
      const label=el.querySelector('.option-label'),text=label.firstChild,range=document.createRange();
      range.setStart(text,text.textContent.length-suffix.length);range.setEnd(text,text.textContent.length);
      const list=el.closest('[role=listbox]'),bounds=list.getBoundingClientRect(),box=label.getBoundingClientRect();
      const fragments=[...range.getClientRects()];return fragments.length>0&&fragments.every(r=>r.left>=Math.max(bounds.left,box.left)-1&&r.right<=Math.min(bounds.left+list.clientWidth,box.right)+1&&r.top>=Math.max(bounds.top,box.top)-1&&r.bottom<=Math.min(bounds.top+list.clientHeight,box.bottom)+1);
    },suffix)).toBe(true);
  }
  expect(await list.evaluate(el=>el.scrollWidth)).toBe(await list.evaluate(el=>el.clientWidth));
  await page.evaluate(()=>api.changes.length=0);await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
  await expect(list).toHaveCount(0);
  expect(await page.evaluate(()=>({value:api.model.value,payload:new FormData(document.querySelector('form')).get('address'),changes:api.changes}))).toEqual({value:'pat@'+domains[1],payload:'pat@'+domains[1],changes:['pat@'+domains[1]]});
});
