import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/compound.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('compound forms use shared email suggestions and OTP normalization',async({page})=>{
 const email=page.locator('.palm-ui-email-input__text');await email.fill('Case@ex');
 await page.getByRole('option',{name:'Case@example.com',exact:true}).click();
 await expect(email).toHaveValue('Case@example.com');
 const code=page.locator('.palm-ui-otp-input input[data-index]').first();
 await code.fill('１２٣۴');
 await expect.poll(()=>page.evaluate(()=>window.api.values().otp)).toBe('1234');
 expect(await page.evaluate(()=>window.api.completed)).toEqual(['1234']);
});
test('default password estimator runs in a packaged worker and publishes only a ready score',async({page})=>{
 const workerUrls=[];
 page.on('worker',worker=>workerUrls.push(worker.url()));
 await page.locator('.palm-ui-password-input input[type=password]').fill('a-long-example-password-2026');
 await expect.poll(()=>page.evaluate(()=>window.api.scores.at(-1)?.status),{timeout:10000}).toBe('ready');
 expect(await page.evaluate(()=>window.api.scores.at(-1).score)).toBeGreaterThanOrEqual(0);
 expect(workerUrls.some(url=>url.startsWith('blob:')||url.startsWith('data:'))).toBe(true);
 await page.evaluate(()=>window.api.destroy());
});

test('TagInput uses canonical suggestions, reports rejections, edits and submits repeated form values',async({page})=>{
 const box=page.locator('.palm-ui-tag-input'), input=box.getByRole('combobox',{name:'Tags'});
 await input.fill('cafe'); await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.rejections.at(-1)?.[1])).toBe('duplicate');
 await input.fill('Type'); await input.press('ArrowDown'); await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.values().tags)).toEqual(['Café','TypeScript']);
 await input.fill('blocked'); await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.rejections.at(-1)?.[1])).toBe('notInList');
 await input.fill(''); await input.press('ArrowLeft');
 await page.keyboard.press('F2');
 const editor=box.locator('input.palm-ui-tag-input__editor:not(.palm-ui-tag-input__draft)');
 await expect(editor).toBeFocused();
 await editor.fill('JS'); await editor.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.values().tags)).toEqual(['Café','JS']);
 expect(await page.evaluate(()=>new FormData(document.getElementById('form')).getAll('tags'))).toEqual(['Café','JS']);
 await page.evaluate(()=>document.getElementById('form').reset());
 await expect.poll(()=>page.evaluate(()=>window.api.values().tags)).toEqual(['Café']);
});


test('OTP accepts keyboard input after an external value replaces a completed code',async({page})=>{
 const inputs=page.locator('.palm-ui-otp-input input[data-index]');
 await inputs.first().click();
 await page.keyboard.type('1234');
 await expect(inputs.last()).toBeFocused();
 await expect.poll(()=>page.evaluate(()=>window.api.values().otp)).toBe('1234');
 await page.evaluate(()=>window.api.setOtp('123'));
 await expect(inputs.last()).toHaveValue('');
 await expect(inputs.last()).toBeFocused();
 await page.keyboard.type('5');
 await expect.poll(()=>page.evaluate(()=>window.api.values().otp)).toBe('1235');
 expect(await page.evaluate(()=>window.api.completed)).toEqual(['1234','1235']);
});


test('OTP discards a retired IME composition after an external reset',async({page})=>{
 const inputs=page.locator('.palm-ui-otp-input input[data-index]');
 const first=inputs.first();
 await first.focus();
 await first.evaluate(el=>{
   el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
   el.value='１２';
   el.dispatchEvent(new InputEvent('input',{bubbles:true,data:'１２',isComposing:true,inputType:'insertCompositionText'}));
 });
 expect(await page.evaluate(()=>window.api.values().otp)).toBe('');
 await page.evaluate(()=>window.api.setOtp('3'));
 await expect(first).toHaveValue('3');
 await first.evaluate(el=>{
   el.value='１２';
   el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'１２'}));
 });
 await expect(first).toHaveValue('3');
 await expect(inputs.nth(1)).toHaveValue('');
 expect(await page.evaluate(()=>window.api.values().otp)).toBe('3');
 expect(await page.evaluate(()=>window.api.completed)).toEqual([]);
});


test('OTP handles Gecko terminal IME input without duplicate model updates or focus movement',async({page})=>{
 const inputs=page.locator('.palm-ui-otp-input input[data-index]');
 await inputs.first().focus();
 await inputs.first().evaluate(el=>{
   el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
   el.value='１２٣۴';
   el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'１２٣۴'}));
   el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:'１２٣۴',isComposing:false}));
 });
 await expect(inputs.last()).toBeFocused();
 expect(await inputs.evaluateAll(nodes=>nodes.map(el=>el.value).join(''))).toBe('1234');
 expect(await page.evaluate(()=>window.api.completed)).toEqual(['1234']);
 expect(await page.evaluate(()=>window.api.values().otp)).toBe('1234');
 await inputs.first().evaluate(el=>{
   const event=new ClipboardEvent('paste',{bubbles:true,cancelable:true});
   Object.defineProperty(event,'clipboardData',{value:{getData:()=>''}});
   el.dispatchEvent(event);
 });
 expect(await page.evaluate(()=>window.api.values().otp)).toBe('1234');
});

test('Vue form resets preserve newer controlled models and numeric and tag drafts',async({page})=>{
 const result=await page.evaluate(async()=>{
   const form=document.querySelector('#form'),tick=()=>new Promise(resolve=>setTimeout(resolve,40));
   const read=()=>{const data=new FormData(form);return {email:data.get('email'),phone:data.get('phone'),otp:data.get('otp'),password:data.get('password'),tags:data.getAll('tags'),number:data.get('number'),amount:data.get('amount'),text:data.get('text')}};
   form.reset();window.api.setAll();await tick();const afterUpdate=read();
   form.reset();await tick();const baseline=read();
   form.addEventListener('reset',()=>window.api.setAll(),{once:true});
   form.reset();await tick();const duringReset=read();
   form.reset();
   const number=form.querySelector('input[name=number]'),tag=form.querySelector('.palm-ui-tag-input__draft');
   number.value='broken';number.dispatchEvent(new InputEvent('input',{bubbles:true}));
   tag.value='draft';tag.dispatchEvent(new InputEvent('input',{bubbles:true}));
   await tick();const drafts={number:number.value,tag:tag.value};
   return {afterUpdate,baseline,duringReset,drafts};
 });
 const expected={email:'Case@example.com',phone:'+14155552671',otp:'1234',password:'new-password',tags:['Other'],number:'3',amount:'42.25',text:'11223344'};
 expect(result.afterUpdate).toEqual(expected);
 expect(result.duringReset).toEqual(expected);
 expect(result.baseline).toEqual({email:'',phone:'',otp:'',password:'',tags:['Café'],number:'1',amount:'12.5',text:'1234'});
 expect(result.drafts).toEqual({number:'broken',tag:'draft'});
});
