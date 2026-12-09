import {test,expect} from './coverage-fixture.mjs';
test.use({timezoneId:'America/New_York',viewport:{width:1280,height:1200}});
test.beforeEach(async({page})=>{await page.goto('/tests/browser/date-picker.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue uses normalized native values, synchronous form commit and reset',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});await expect(input).toHaveValue('09:30');
 await input.fill('09:45');
 const result=await page.evaluate(()=>{
   const form=document.querySelector('#form');let submitted=null;
   form.addEventListener('submit',e=>{if(!e.defaultPrevented)submitted=new FormData(form).get('time');e.preventDefault();},{once:true});
   form.requestSubmit();return submitted;
 });
 expect(result).toBe('09:45');await expect.poll(()=>page.evaluate(()=>window.api.time.value)).toBe('09:45');
 await page.evaluate(()=>document.querySelector('#form').reset());await expect(input).toHaveValue('09:30');
 await expect.poll(()=>page.evaluate(()=>window.api.time.value)).toBe('09:30');
});
test('Vue calendar time preserves the later DST fold',async({page})=>{
 const minute=page.locator('.palm-ui-date-picker__calendar-time-wheels').getByRole('listbox',{name:'Minutes',exact:true});await minute.press('ArrowDown');
 await expect.poll(()=>page.evaluate(()=>window.api.date.value.toISOString())).toBe('2024-11-03T06:31:00.000Z');
});
test('Vue range confirmation is committed once and unmount releases native controls',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const input=page.getByRole('combobox',{name:'Range'});await input.scrollIntoViewIfNeeded();await input.focus();await input.press('ArrowDown');
 await expect(input).toHaveAttribute('aria-expanded','true').catch(error=>{throw new Error(error.message+'; browser errors: '+errors.join('; '));});
 await page.getByRole('button',{name:'Last 7 days',exact:true}).click();
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('range'))).toBe('');
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('range'))).toBe('2026-07-08/2026-07-14');
 expect(await page.evaluate(()=>window.api.events.filter(e=>e[0]==='range'))).toEqual([['range','select']]);
 await page.evaluate(()=>window.api.app.unmount());await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);
});

test('equivalent reactive options do not discard an uncommitted range on parent rerender',async({page})=>{
 const input=page.getByRole('combobox',{name:'Range'});
 await input.focus();await input.press('ArrowDown');
 await page.getByRole('button',{name:'Last 7 days',exact:true}).click();
 await page.evaluate(()=>window.api.rerender.value++);
 await expect(page.locator('main[data-render="1"]')).toBeVisible();
 await expect(page.getByRole('button',{name:'Last 7 days',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('range'))).toBe('');
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('range'))).toBe('2026-07-08/2026-07-14');
});
test('controlled time proposals rejected by the parent reconcile to the authoritative value',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});await expect(input).toHaveValue('09:30');
 await page.evaluate(()=>{window.api.acceptTime.value=false;});
 await input.fill('09:45');await input.press('Enter');
 await expect(input).toHaveValue('09:30');
 expect(await page.evaluate(()=>({model:window.api.time.value,form:new FormData(document.querySelector('#form')).get('time'),events:window.api.events.filter(e=>e[0]==='time')}))).toEqual({model:'09:31',form:'09:30',events:[['time','09:45','input']]});
});
test('simultaneous Vue options and model changes commit once with the latest constraints',async({page})=>{
 await page.evaluate(()=>{window.api.timeOptions.minTime='11:00';window.api.time.value='11:30';});
 await expect(page.getByRole('combobox',{name:'Time'})).toHaveValue('11:30');
 expect(await page.evaluate(()=>({form:new FormData(document.querySelector('#form')).get('time'),events:window.api.events.filter(e=>e[0]==='time')}))).toEqual({form:'11:30',events:[]});
});

test('removing Vue props clears prior native form metadata and options',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});
 await expect(input).toHaveValue('09:30');
 await page.evaluate(()=>{window.api.timeName.value=undefined;window.api.timeLabel.value=undefined;window.api.useTimeOptions.value=false;});
 const field=page.getByRole('combobox',{name:'Time picker',exact:true});
 await expect(field).toHaveValue('09:31');
 await expect(page.getByText('Time',{exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).has('time'))).toBe(false);
 await page.evaluate(()=>{window.api.timeName.value='restored';});
 await expect.poll(()=>page.evaluate(()=>new FormData(document.querySelector('#form')).get('restored'))).toBe('09:31');
});
