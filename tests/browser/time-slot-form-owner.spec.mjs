import {test,expect} from './coverage-fixture.mjs';

for(const destination of ['document','open-shadow','closed-shadow','iframe']){
 for(const mode of ['move','detached','explicit-refresh']){
  test(`Vue time slot reset tracks form ownership: ${destination}, ${mode}`,async({page})=>{
   await page.goto('/tests/browser/time-slot-form-owner.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
   await page.evaluate(mode=>window.mountPicker(mode==='detached'),mode);
   const state=()=>page.evaluate(()=>{
    const p=window.probe,form=p.form??p.oldForm;
    const radios=[...p.field.querySelectorAll('input')];
    return {model:p.model.value,checked:radios.filter(x=>x.checked).map(x=>x.value),serialized:new FormData(form).get('slot'),
     currentOwner:radios.every(x=>x.form===form),events:p.events.slice()};
   });
   const expected=(model,events)=>({model,checked:[model],serialized:model,currentOwner:true,events});
   const click=async target=>{
    const point=await page.evaluate(target=>{
     const p=window.probe,element=target==='reset'?p.reset:p.field.querySelector('input[value=b]').closest('label');
     const r=element.getBoundingClientRect(),f=p.frame?.getBoundingClientRect();
     return {x:r.x+r.width/2+(f?.x??0),y:r.y+r.height/2+(f?.y??0)};
    },target);
    await page.mouse.click(point.x,point.y);
   };
   if(mode==='explicit-refresh'){
    await click('b');await expect.poll(state).toEqual(expected('b',['b']));
   }
   if(mode==='explicit-refresh'){
    // No browser turn between relocation, refresh and native reset.
    await page.evaluate(destination=>{
     window.movePicker(destination);
     window.probe.component.value.refreshFormOwner();
     window.probe.form.reset();
    },destination);
    await expect.poll(state).toEqual(expected('a',['b','a']));
    await page.evaluate(()=>{window.probe.events.length=0;});
   }else{
    await page.evaluate(destination=>window.movePicker(destination),destination);
    await expect.poll(state).toEqual(expected('a',[]));
   }
   await click('b');await expect.poll(state).toEqual(expected('b',['b']));
   await page.evaluate(()=>window.probe.oldForm.reset());
   await expect.poll(state).toEqual(expected('b',['b']));
   await page.evaluate(()=>window.probe.form.addEventListener('reset',e=>e.preventDefault(),{once:true}));
   await click('reset');await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
   await expect.poll(state).toEqual(expected('b',['b']));
   await click('reset');await expect.poll(state).toEqual(expected('a',['b','a']));
   await click('b');await expect.poll(state).toEqual(expected('b',['b','a','b']));
   await click('reset');await expect.poll(state).toEqual(expected('a',['b','a','b','a']));
   await page.evaluate(()=>{window.probe.app.unmount();window.probe.form.reset();});
   expect(await page.evaluate(()=>({events:window.probe.events,connected:window.probe.field.isConnected}))).toEqual({events:['b','a','b','a'],connected:false});
  });
 }
}
