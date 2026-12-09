import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/audit-reset.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue selection primitives, sliders, booking and select preserve newer values after native reset',async({page})=>{
 const form=page.locator('#form'),controls=form.locator('input[type=checkbox],input[type=radio],input[type=range]');
 const original=await controls.evaluateAll(nodes=>nodes.length);
 expect(original).toBe(9);
 const retained=await form.evaluateHandle(el=>[...el.querySelectorAll('input[type=checkbox],input[type=radio],input[type=range]')]);
 const read=()=>page.evaluate(()=>{
   const form=document.querySelector('#form'),d=new FormData(form);
   const fields=[...form.querySelectorAll('input[type=checkbox],input[type=radio],input[type=range]')];
   return {model:window.api.values(),entries:[...d.entries()].sort(([a],[b])=>a.localeCompare(b)),
     checked:fields.filter(input=>input.type!=='range').map(input=>[input.name,input.value,input.checked]),
     ranges:fields.filter(input=>input.type==='range').map(input=>[input.name,input.value])};
 });
 const settle=()=>page.evaluate(async()=>{
   await new Promise(resolve=>setTimeout(resolve,0));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
 const expected={model:{checked:true,radio:'b',sw:true,elastic:60,track:[3,9],slot:'b',choice:'b'},
   entries:[['check','on'],['choice','b'],['price[]','3'],['price[]','9'],['radio','b'],['slot','b'],['switch','on'],['volume','60']],
   checked:[['check','on',true],['radio','a',false],['radio','b',true],['switch','on',true],['slot','a',false],['slot','b',true]],
   ranges:[['volume','60'],['price[]','3'],['price[]','9']]};
 const baseline={model:{checked:false,radio:'a',sw:false,elastic:25,track:[0,10],slot:'a',choice:'a'},
   entries:[['choice','a'],['price[]','0'],['price[]','10'],['radio','a'],['slot','a'],['volume','25']],
   checked:[['check','on',false],['radio','a',true],['radio','b',false],['switch','on',false],['slot','a',true],['slot','b',false]],
   ranges:[['volume','25'],['price[]','0'],['price[]','10']]};
 const verify=async state=>{
   await settle();
   await expect.poll(read).toEqual(state);
   await expect(form.getByRole('combobox',{name:'Choice'})).toContainText(state.model.choice==='a'?'Alpha':'Beta');
   expect(await controls.evaluateAll((nodes,initial)=>nodes.length===initial.length&&nodes.every((node,i)=>node===initial[i]&&node.isConnected&&node.form?.id==='form'),retained)).toBe(true);
 };
 try{
   await verify(baseline);
   await page.evaluate(()=>window.api.setAll());
   await verify(expected);
   await page.evaluate(()=>document.querySelector('#form').reset());
   await verify(baseline);
   // Both actions must occur in the same task to reproduce a later update
   // racing the deferred reconciliation of the native reset.
   await page.evaluate(()=>{document.querySelector('#form').reset();window.api.setAll()});
   await verify(expected);
   await page.evaluate(()=>document.querySelector('#form').reset());
   await verify(baseline);
   await page.evaluate(()=>{
     const form=document.querySelector('#form');
     form.addEventListener('reset',()=>window.api.setAll(),{once:true});
     form.reset();
   });
   await verify(expected);
   const canceledCount=await page.evaluate(()=>{
     const form=document.querySelector('#form');let count=0;
     form.addEventListener('reset',event=>{count++;event.preventDefault()},{once:true});
     form.reset();return count;
   });
   expect(canceledCount).toBe(1);
   await verify(expected);
   await page.evaluate(()=>document.querySelector('#form').reset());
   await verify(baseline);
 }finally{await retained.dispose();}
});
test('Vue color picker distinguishes internal interaction and outside events in a closed shadow root',async({page})=>{
 await page.evaluate(()=>{window.destroyShadowColor=window.mountShadowColor();window.colorProbe.open()});
 const snapshot=()=>page.evaluate(()=>window.colorProbe.state());
 await expect.poll(snapshot).toMatchObject({open:true,focused:true});
 await page.evaluate(()=>window.colorProbe.inside());
 await expect.poll(snapshot).toMatchObject({open:true});
 await page.keyboard.press('Escape');
 await expect.poll(snapshot).toMatchObject({open:false,restored:true});
 await page.evaluate(()=>window.colorProbe.open());
 await expect.poll(snapshot).toMatchObject({open:true});
 await page.evaluate(()=>window.colorProbe.outside());
 await expect.poll(snapshot).toMatchObject({open:false});
 await page.evaluate(()=>window.destroyShadowColor());
});
