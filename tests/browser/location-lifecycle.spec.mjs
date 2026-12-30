import {test,expect} from '@playwright/test';

const scenarios=[
 {kind:'flags',runtime:'production',ownership:'component'},
 {kind:'no-flags',runtime:'production',ownership:'component'},
 {kind:'zone',runtime:'production',ownership:'component'},
 {kind:'no-flags',runtime:'production',ownership:'application'},
 {kind:'no-flags',runtime:'development',ownership:'component'},
 {kind:'no-flags',runtime:'development',ownership:'application'},
 {kind:'flags',runtime:'development',ownership:'application'},
];
for(const {kind,runtime,ownership} of scenarios){
 test('isolated Vue location lifecycle: '+runtime+' '+ownership+' '+kind,async({page,context},info)=>{
   test.setTimeout(120000);
   const url='/tests/browser/location-lifecycle.html';
   await page.goto(runtime==='production'?'http://127.0.0.1:5175'+url:url);
   await expect(page.locator('body')).toHaveAttribute('data-ready','true');
   expect(await page.evaluate(()=>window.locationAudit.runtime)).toBe(runtime);
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   const session=await context.newCDPSession(page);
   async function cycle(){
     await page.evaluate(({kind,ownership})=>window.locationAudit.mount(kind,ownership),{kind,ownership});
     const trigger=page.getByRole('combobox',{name:'Location'});
     await trigger.click();
     await expect(page.getByRole('listbox')).toBeVisible();
     const assets=await page.evaluate(()=>window.locationAudit.capture());
     if(kind==='flags'){
       expect(assets.length).toBe(8);
       const unexpected=assets.filter(src=>!/^https?:/.test(src)).map(src=>({scheme:src.split(':')[0],length:src.length,prefix:src.slice(0,100)}));
       expect(unexpected,'flag resources must stay external in '+runtime).toEqual([]);
     }
     else expect(assets).toEqual([]);
     await page.evaluate(()=>window.locationAudit.unmount());
     await expect(page.locator('#host .palm-ui-selectbox')).toHaveCount(0);
     return assets;
   }
   async function sample(){
     await session.send('HeapProfiler.collectGarbage');
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
     await session.send('HeapProfiler.collectGarbage');
     return {dom:await session.send('Memory.getDOMCounters'),heap:await session.send('Runtime.getHeapUsage'),
       ...await page.evaluate(()=>window.locationAudit.sample())};
   }
   async function idleSample(){
     // Vue's development-only devtools replay can temporarily retain app and
     // component events. Record the immediate state separately and test the
     // same lifetime after that startup window, without disabling devtools.
     if(runtime==='development')await page.waitForTimeout(3500);
     return sample();
   }
   try{
     const cold=await sample();
     const assets=await cycle();
     expect(await cycle()).toEqual(assets);
     const immediateWarm=await sample(),warm=await idleSample(),rounds=[];
     for(let round=0;round<4;round++){
       for(let i=0;i<4;i++)expect(await cycle()).toEqual(assets);
       const immediate=await sample();
       rounds.push({...await idleSample(),immediate});
     }
     const evidence={kind,runtime,ownership,assetCount:assets.length,inlineAssets:assets.filter(src=>src.startsWith('data:')).length,cold,immediateWarm,warm,rounds};
     console.log('ISOLATED_LOCATION_LIFECYCLE '+JSON.stringify(evidence));
     await info.attach('isolated-location-lifecycle.json',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
     const early=[warm,rounds[0],rounds[1]],late=rounds.slice(-2);
     for(const key of ['documents','nodes','jsEventListeners']){
       expect.soft(Math.min(...late.map(row=>row.dom[key])),key+' must not accumulate after warm-up')
         .toBeLessThanOrEqual(Math.max(...early.map(row=>row.dom[key])));
     }
     expect.soft(Math.min(...late.map(row=>row.retainedWrappers)),'detached component wrappers must not accumulate')
       .toBeLessThanOrEqual(Math.max(...early.map(row=>row.retainedWrappers)));
     if(runtime==='production'){
       expect.soft(late.at(-1).retainedWrappers,'retired selector and popup wrappers must be collected after the final production cycle').toBe(0);
     }
     expect(rounds.every(row=>row.historyLength===cold.historyLength)).toBe(true);
     expect(errors).toEqual([]);
   }finally{await session.detach()}
 });
}
