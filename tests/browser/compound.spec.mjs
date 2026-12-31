import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/compound.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('compound forms use shared email suggestions and OTP normalization',async({page})=>{
 const email=page.locator('.palm-ui-email-input__text');await email.fill('Case@ex');
 await page.getByRole('option',{name:'Case@example.com',exact:true}).click();
 await expect(email).toHaveValue('Case@example.com');
 expect(await email.evaluate(el=>el.checkValidity())).toBe(true);
 expect(await page.evaluate(()=>({model:window.api.values().email,form:new FormData(document.getElementById('form')).get('email'),updates:window.api.emailUpdates}))).toEqual({model:'Case@example.com',form:'Case@example.com',updates:['Case@ex','Case@example.com']});
 const inputs=page.locator('.palm-ui-otp-input input[data-index]'),code=inputs.first();
 await code.fill('１２٣۴');
 await expect.poll(()=>page.evaluate(()=>window.api.values().otp)).toBe('1234');
 expect(await inputs.evaluateAll(nodes=>nodes.map(el=>el.value))).toEqual(['1','2','3','4']);
 expect(await code.evaluate(el=>el.checkValidity())).toBe(true);
 expect(await page.evaluate(()=>({completed:window.api.completed,updates:window.api.otpUpdates,form:new FormData(document.getElementById('form')).get('otp')}))).toEqual({completed:['1234'],updates:['1234'],form:'1234'});
});
test('default password estimator runs in a packaged worker and publishes only a ready score',async({page})=>{
 const workers=[];
 page.on('worker',worker=>workers.push(worker));
 await page.locator('.palm-ui-password-input input[type=password]').fill('a-long-example-password-2026');
 await expect.poll(()=>page.evaluate(()=>window.api.scores.at(-1)?.status),{timeout:10000}).toBe('ready');
 const states=await page.evaluate(()=>window.api.scores);
 expect(states.some(state=>state.status==='pending')).toBe(true);
 const ready=states.filter(state=>state.status==='ready');
 expect(ready).toHaveLength(1);
 expect(Number.isInteger(ready[0].score)).toBe(true);
 expect(ready[0].score).toBeGreaterThanOrEqual(0);
 expect(ready[0].score).toBeLessThanOrEqual(4);
 expect(workers).toHaveLength(1);
 expect(workers[0].url()).toMatch(/^(blob:|data:)/);
 const closed=new Promise(resolve=>workers[0].once('close',resolve));
 await page.evaluate(()=>window.api.destroy());
 await closed;
 expect(page.workers()).not.toContain(workers[0]);
 expect(await page.evaluate(()=>window.api.scores)).toEqual(states);
});

test('TagInput uses canonical suggestions, reports rejections, edits and submits repeated form values',async({page})=>{
 const box=page.locator('.palm-ui-tag-input'), input=box.getByRole('combobox',{name:'Tags'});
 await input.fill('cafe'); await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.rejections)).toEqual([['Café','duplicate']]);
 expect(await page.evaluate(()=>({values:window.api.values().tags,updates:window.api.tagUpdates,form:new FormData(document.getElementById('form')).getAll('tags')}))).toEqual({values:['Café'],updates:[],form:['Café']});
 await input.fill('Type'); await input.press('ArrowDown'); await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.values().tags)).toEqual(['Café','TypeScript']);
 await input.fill('blocked'); await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.rejections)).toEqual([['Café','duplicate'],['blocked','notInList']]);
 expect(await page.evaluate(()=>({values:window.api.values().tags,updates:window.api.tagUpdates}))).toEqual({values:['Café','TypeScript'],updates:[['Café','TypeScript']]});
 await input.fill(''); await input.press('ArrowLeft');
 await page.keyboard.press('F2');
 const editor=box.locator('input.palm-ui-tag-input__editor:not(.palm-ui-tag-input__draft)');
 await expect(editor).toBeFocused();
 await editor.fill('JS'); await editor.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.api.values().tags)).toEqual(['Café','JS']);
 expect(await page.evaluate(()=>({form:new FormData(document.getElementById('form')).getAll('tags'),updates:window.api.tagUpdates}))).toEqual({form:['Café','JS'],updates:[['Café','TypeScript'],['Café','JS']]});
 await page.evaluate(()=>document.getElementById('form').reset());
 await expect.poll(()=>page.evaluate(()=>({model:window.api.values().tags,form:new FormData(document.getElementById('form')).getAll('tags'),updates:window.api.tagUpdates}))).toEqual({model:['Café'],form:['Café'],updates:[['Café','TypeScript'],['Café','JS'],['Café']]});
});


function readOtp(page){
 return page.evaluate(()=>({
  model:window.api.values().otp, updates:window.api.otpUpdates, completed:window.api.completed,
  submitted:new FormData(document.getElementById('form')).get('otp'),
 }));
}

test('OTP accepts a later external value matching a rejected edit',async({page})=>{
 await page.evaluate(()=>window.api.configureOtp({accept:false,length:4}));
 const slots=page.getByRole('group',{name:'Code'}).getByRole('textbox');
 await slots.first().fill('1234');
 await expect(slots.first()).toHaveValue('');
 expect(await readOtp(page)).toEqual({model:'',submitted:'',updates:['1234'],completed:['1234']});
 await page.evaluate(()=>window.api.setOtp('1234'));
 expect(await readOtp(page)).toEqual({model:'1234',submitted:'1234',updates:['1234'],completed:['1234']});
 expect(await slots.evaluateAll(inputs=>inputs.map(input=>input.value))).toEqual(['1','2','3','4']);
});

test('OTP restores the full parent code after a rejected length change is undone',async({page})=>{
 const slots=page.getByRole('group',{name:'Code'}).getByRole('textbox');
 const setLength=length=>page.evaluate(length=>window.api.configureOtp({accept:false,length}),length);
 await page.evaluate(()=>window.api.setOtp('1234'));
 await expect(slots.last()).toHaveValue('4');
 await setLength(3);
 await expect(slots).toHaveCount(3);
 expect(await page.evaluate(()=>window.api.otpUpdates)).toEqual(['123']);
 await setLength(4);
 await expect(slots).toHaveCount(4);
 expect(await readOtp(page)).toEqual({model:'1234',submitted:'1234',updates:['123'],completed:[]});
 await expect(slots.last()).toHaveValue('4');
 expect(await slots.first().evaluate(input=>input.checkValidity())).toBe(true);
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
 expect(await inputs.first().evaluate(el=>({valid:el.checkValidity(),customError:el.validity.customError}))).toEqual({valid:false,customError:true});
 expect(await page.evaluate(()=>new FormData(document.getElementById('form')).get('otp'))).toBe('123');
 await page.keyboard.type('5');
 await expect.poll(()=>page.evaluate(()=>window.api.values().otp)).toBe('1235');
 expect(await page.evaluate(()=>({completed:window.api.completed,form:new FormData(document.getElementById('form')).get('otp'),updates:window.api.otpUpdates}))).toEqual({completed:['1234','1235'],form:'1235',updates:['1','12','123','1234','1235']});
 expect(await inputs.first().evaluate(el=>el.checkValidity())).toBe(true);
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
 expect(await page.evaluate(()=>({model:window.api.values().otp,completed:window.api.completed,updates:window.api.otpUpdates,form:new FormData(document.getElementById('form')).get('otp')}))).toEqual({model:'3',completed:[],updates:[],form:'3'});
 await first.evaluate(el=>{
  el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
  el.value='５６７８';
  el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'５６７８'}));
 });
 await expect.poll(()=>page.evaluate(()=>({model:window.api.values().otp,completed:window.api.completed,updates:window.api.otpUpdates,form:new FormData(document.getElementById('form')).get('otp')}))).toEqual({model:'5678',completed:['5678'],updates:['5678'],form:'5678'});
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
 expect(await page.evaluate(()=>({completed:window.api.completed,updates:window.api.otpUpdates,model:window.api.values().otp,form:new FormData(document.getElementById('form')).get('otp')}))).toEqual({completed:['1234'],updates:['1234'],model:'1234',form:'1234'});
 await inputs.first().evaluate(el=>{
   const event=new ClipboardEvent('paste',{bubbles:true,cancelable:true});
   Object.defineProperty(event,'clipboardData',{value:{getData:()=>''}});
   el.dispatchEvent(event);
 });
 expect(await page.evaluate(()=>window.api.values().otp)).toBe('1234');
});

test('Vue form reset respects newer model updates and preserves newer uncommitted drafts',async({page})=>{
 const baseline={email:'',phone:'',otp:'',password:'',tags:['Café'],number:1,amount:12.5,text:'1234'};
 const changed={email:'Case@example.com',phone:'+14155552671',otp:'1234',password:'new-password',tags:['Other'],number:3,amount:42.25,text:'11223344'};
 const submitted=model=>({...model,number:String(model.number),amount:String(model.amount)});
 const read=()=>page.evaluate(()=>{
  const form=document.querySelector('#form'),data=new FormData(form);
  const number=form.querySelector('input[name=number]'),tag=form.querySelector('.palm-ui-tag-input__draft');
  return {model:window.api.values(),form:{email:data.get('email'),phone:data.get('phone'),otp:data.get('otp'),password:data.get('password'),tags:data.getAll('tags'),number:data.get('number'),amount:data.get('amount'),text:data.get('text')},
   draft:{number:number.value,tag:tag.value,numericError:number.validity.customError}};
 });
 const expected=model=>({model,form:submitted(model),draft:{number:String(model.number),tag:'',numericError:false}});
 // Allow the native reset event/default action and already queued tasks to
 // complete; assertions then wait for the public form state, not a fixed sleep.
 const settle=()=>page.evaluate(async()=>{
  await new Promise(resolve=>setTimeout(resolve,0));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
 const verify=async state=>{await settle();await expect.poll(read).toEqual(state)};
 await verify(expected(baseline));
 await page.evaluate(()=>window.api.setAll());
 await verify(expected(changed));
 await page.evaluate(()=>document.querySelector('#form').reset());
 await verify(expected(baseline));
 // Keep these actions in the same browser task to exercise the reset race.
 await page.evaluate(()=>{document.querySelector('#form').reset();window.api.setAll()});
 await verify(expected(changed));
 await page.evaluate(()=>document.querySelector('#form').reset());
 await verify(expected(baseline));
 await page.evaluate(()=>{
  const form=document.querySelector('#form');
  form.addEventListener('reset',()=>window.api.setAll(),{once:true});
  form.reset();
 });
 await verify(expected(changed));
 await page.evaluate(()=>{
  const form=document.querySelector('#form');
  form.addEventListener('reset',event=>event.preventDefault(),{once:true});
  form.reset();
 });
 await verify(expected(changed));
 // Establish a real successful reset before simulating input events that
 // arrive after a subsequent reset's native action but before reconciliation.
 await page.evaluate(()=>document.querySelector('#form').reset());
 await verify(expected(baseline));
 await page.evaluate(()=>{
  const form=document.querySelector('#form');
  form.reset();
  const number=form.querySelector('input[name=number]'),tag=form.querySelector('.palm-ui-tag-input__draft');
  number.value='broken';number.dispatchEvent(new InputEvent('input',{bubbles:true}));
  tag.value='draft';tag.dispatchEvent(new InputEvent('input',{bubbles:true}));
 });
 await verify({model:baseline,form:{...submitted(baseline),number:'broken'},draft:{number:'broken',tag:'draft',numericError:true}});
 await page.evaluate(()=>document.querySelector('#form').reset());
 await verify(expected(baseline));
});
