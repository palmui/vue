import {test,expect} from './coverage-fixture.mjs';
test.use({timezoneId:'America/New_York',viewport:{width:1280,height:1200}});
test.beforeEach(async({page})=>{await page.goto('/tests/browser/date-picker.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue uses normalized native values, synchronous form commit and reset',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});
 const read=()=>page.evaluate(()=>({model:api.time.value,form:new FormData(document.querySelector('#form')).getAll('time'),proposals:api.proposals.filter(e=>e[0]==='time'),events:api.events.filter(e=>e[0]==='time')}));
 await expect(input).toHaveValue('09:30');
 expect(await read()).toEqual({model:'09:31',form:['09:30'],proposals:[],events:[]});
 // Invalid text must neither replace the committed value nor pass native
 // form validation. The parent still owns its original unnormalized model.
 await input.fill('09:31');await input.press('Enter');
 await expect(input).toHaveAttribute('aria-invalid','true');
 expect(await input.evaluate(el=>el.validity.customError)).toBe(true);
 expect(await read()).toEqual({model:'09:31',form:['09:30'],proposals:[],events:[]});
 await input.fill('09:45');
 const result=await page.evaluate(()=>{
   const form=document.querySelector('#form');let submitted=null;
   form.addEventListener('submit',e=>{if(!e.defaultPrevented)submitted=new FormData(form).getAll('time');e.preventDefault();},{once:true});
   form.requestSubmit();return submitted;
 });
 expect(result).toEqual(['09:45']);
 await expect(input).toHaveValue('09:45');
 expect(await input.evaluate(el=>el.checkValidity())).toBe(true);
 await expect.poll(read).toEqual({model:'09:45',form:['09:45'],proposals:[['time','09:45']],events:[['time','09:45','input']]});
 await page.evaluate(()=>document.querySelector('#form').reset());
 await expect(input).toHaveValue('09:30');
 await expect.poll(read).toEqual({model:'09:30',form:['09:30'],proposals:[['time','09:45'],['time','09:30']],events:[['time','09:45','input'],['time','09:30','reset']]});
});
test('Vue calendar time preserves the later DST fold in both model and native form data',async({page})=>{
 const minute=page.locator('.palm-ui-date-picker__calendar-time-wheels').getByRole('listbox',{name:'Minutes',exact:true});
 const read=()=>page.evaluate(()=>{
   const date=api.date.value;
   return {instant:date.toISOString(),local:[date.getFullYear(),date.getMonth()+1,date.getDate(),date.getHours(),date.getMinutes()],offset:date.getTimezoneOffset(),form:new FormData(document.querySelector('#form')).getAll('date'),proposals:api.proposals.filter(e=>e[0]==='date'),events:api.events.filter(e=>e[0]==='date')};
 });
 const initial=await read();
 expect(initial).toMatchObject({instant:'2024-11-03T06:30:00.000Z',local:[2024,11,3,1,30],offset:300,proposals:[],events:[]});
 expect(initial.form).toHaveLength(1);
 expect(initial.form[0]).toContain('2024-11-03');
 expect(initial.form[0]).toContain('01:30');
 await minute.press('ArrowDown');
 await expect.poll(async()=>(await read()).instant).toBe('2024-11-03T06:31:00.000Z');
 const changed=await read();
 expect(changed).toMatchObject({local:[2024,11,3,1,31],offset:300,proposals:[['date','2024-11-03T06:31:00.000Z']]});
 expect(changed.form).toEqual([initial.form[0].replace('01:30','01:31')]);
 expect(changed.events).toHaveLength(1);
 expect(changed.events[0].slice(0,2)).toEqual(['date','2024-11-03T06:31:00.000Z']);
 await minute.press('ArrowUp');
 await expect.poll(async()=>(await read()).instant).toBe(initial.instant);
 const recovered=await read();
 expect(recovered).toMatchObject({local:initial.local,offset:300,form:initial.form,proposals:[['date','2024-11-03T06:31:00.000Z'],['date',initial.instant]]});
 expect(recovered.events).toHaveLength(2);
 expect(recovered.events[1]).toEqual(['date',initial.instant,changed.events[0][2]]);
});
test('Vue range confirmation discards canceled drafts and commits the exact range once',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const input=page.getByRole('combobox',{name:'Range'});
 const read=()=>page.evaluate(()=>({model:api.rangeValue(),form:new FormData(document.querySelector('#form')).getAll('range'),proposals:api.proposals.filter(e=>e[0]==='range'),events:api.events.filter(e=>e[0]==='range')}));
 const baseline={model:{start:null,end:null},form:[''],proposals:[],events:[]};
 const selected={start:'2026-07-08',end:'2026-07-14'};
 const preset=page.getByRole('button',{name:'Last 7 days',exact:true}),apply=page.getByRole('button',{name:'Apply',exact:true});
 const open=async()=>{
   await input.scrollIntoViewIfNeeded();await input.focus();await input.press('ArrowDown');
   await expect(input).toHaveAttribute('aria-expanded','true');
 };
 await expect.poll(read).toEqual(baseline);
 await open();
 await expect(apply).toBeDisabled();
 await preset.click();
 await expect(preset).toHaveAttribute('aria-pressed','true');
 await expect(apply).toBeEnabled();
 expect(await read()).toEqual(baseline);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(input).toHaveAttribute('aria-expanded','false');
 await expect(input).toBeFocused();
 expect(await read()).toEqual(baseline);
 await open();
 await expect(apply).toBeDisabled();
 await expect(preset).not.toHaveAttribute('aria-pressed','true');
 await preset.click();
 await apply.click();
 await expect(input).toHaveAttribute('aria-expanded','false');
 await expect(input).toBeFocused();
 await expect.poll(read).toEqual({model:selected,form:['2026-07-08/2026-07-14'],proposals:[['range',selected]],events:[['range','select',selected]]});
 const retained=await input.elementHandle();
 try{
   await page.evaluate(()=>window.api.app.unmount());
   await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);
   expect(await retained.evaluate(node=>node.isConnected)).toBe(false);
   expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).getAll('range'))).toEqual([]);
   expect(errors).toEqual([]);
 }finally{await retained.dispose();}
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
 expect(await page.evaluate(()=>({model:window.api.time.value,form:new FormData(document.querySelector('#form')).getAll('time'),proposals:window.api.proposals.filter(e=>e[0]==='time'),events:window.api.events.filter(e=>e[0]==='time')}))).toEqual({model:'09:31',form:['09:30'],proposals:[['time','09:45']],events:[['time','09:45','input']]});
 await page.evaluate(()=>window.api.acceptTime.value=true);
 await input.fill('10:15');await input.press('Enter');
 await expect(input).toHaveValue('10:15');
 await expect.poll(()=>page.evaluate(()=>({model:api.time.value,form:new FormData(document.querySelector('#form')).getAll('time'),proposals:api.proposals.filter(e=>e[0]==='time'),events:api.events.filter(e=>e[0]==='time')}))).toEqual({model:'10:15',form:['10:15'],proposals:[['time','09:45'],['time','10:15']],events:[['time','09:45','input'],['time','10:15','input']]});
});
test('simultaneous Vue options and model changes commit once with the latest constraints',async({page})=>{
 await page.evaluate(()=>{window.api.timeOptions.minTime='11:00';window.api.time.value='11:30';});
 await expect(page.getByRole('combobox',{name:'Time'})).toHaveValue('11:30');
 expect(await page.evaluate(()=>({model:api.time.value,form:new FormData(document.querySelector('#form')).getAll('time'),proposals:api.proposals.filter(e=>e[0]==='time'),events:api.events.filter(e=>e[0]==='time')}))).toEqual({model:'11:30',form:['11:30'],proposals:[],events:[]});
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
