import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/audit-reset.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue selection primitives, sliders, booking and select preserve newer values after native reset',async({page})=>{
 const result=await page.evaluate(async()=>{
   const form=document.querySelector('#form'),tick=()=>new Promise(resolve=>setTimeout(resolve,40));
   const read=()=>{const d=new FormData(form);return {model:window.api.values(),checks:[...form.querySelectorAll('input[type=checkbox]')].map(e=>e.checked),radio:d.get('radio'),volume:d.get('volume'),price:d.getAll('price[]'),slot:d.get('slot'),choice:d.get('choice')}};
   form.reset();window.api.setAll();await tick();const afterUpdate=read();
   form.reset();await tick();const baseline=read();
   form.addEventListener('reset',()=>window.api.setAll(),{once:true});form.reset();await tick();const duringReset=read();
   form.addEventListener('reset',e=>e.preventDefault(),{once:true});form.reset();await tick();const canceled=read();
   return {afterUpdate,baseline,duringReset,canceled};
 });
 const expected={model:{checked:true,radio:'b',sw:true,elastic:60,track:[3,9],slot:'b',choice:'b'},checks:[true,true],radio:'b',volume:'60',price:['3','9'],slot:'b',choice:'b'};
 expect(result.afterUpdate).toEqual(expected);expect(result.duringReset).toEqual(expected);expect(result.canceled).toEqual(expected);
 expect(result.baseline).toEqual({model:{checked:false,radio:'a',sw:false,elastic:25,track:[0,10],slot:'a',choice:'a'},checks:[false,false],radio:'a',volume:'25',price:['0','10'],slot:'a',choice:'a'});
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
