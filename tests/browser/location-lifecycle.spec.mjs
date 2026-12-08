import {test,expect} from '@playwright/test';

for(const kind of ['flags','no-flags','zone']){
 test('isolated Vue location lifecycle without gallery navigation: '+kind,async({page,context},info)=>{
   test.setTimeout(90000);
   await page.goto('/tests/browser/location-lifecycle.html');
   await expect(page.locator('body')).toHaveAttribute('data-ready','true');
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   const session=await context.newCDPSession(page);
   async function cycle(){
     await page.evaluate(kind=>window.locationAudit.mount(kind),kind);
     const trigger=page.getByRole('combobox',{name:'Location'});
     await trigger.click();
     await expect(page.getByRole('listbox')).toBeVisible();
     const assets=await page.evaluate(()=>window.locationAudit.capture());
     if(kind==='flags')expect(assets.length).toBeGreaterThan(0);
     else expect(assets).toEqual([]);
     await page.evaluate(()=>window.locationAudit.unmount());
     await expect(page.locator('#host')).toBeEmpty();
     return assets;
   }
   async function sample(){
     await session.send('HeapProfiler.collectGarbage');
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
     await session.send('HeapProfiler.collectGarbage');
     return {dom:await session.send('Memory.getDOMCounters'),heap:await session.send('Runtime.getHeapUsage'),
       ...await page.evaluate(()=>window.locationAudit.sample())};
   }
   try{
     const cold=await sample();
     const assets=await cycle();
     expect(await cycle()).toEqual(assets);
     const warm=await sample(),rounds=[];
     for(let round=0;round<4;round++){
       for(let i=0;i<4;i++)expect(await cycle()).toEqual(assets);
       rounds.push(await sample());
     }
     const evidence={kind,assets,cold,warm,rounds};
     console.log('ISOLATED_LOCATION_LIFECYCLE '+JSON.stringify(evidence));
     await info.attach('isolated-location-lifecycle.json',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
     const early=[warm,rounds[0],rounds[1]],late=rounds.slice(-2);
     for(const key of ['documents','nodes','jsEventListeners']){
       expect.soft(Math.min(...late.map(row=>row.dom[key])),key+' must not accumulate after warm-up')
         .toBeLessThanOrEqual(Math.max(...early.map(row=>row.dom[key])));
     }
     expect(rounds.every(row=>row.historyLength===cold.historyLength)).toBe(true);
     expect(errors).toEqual([]);
   }finally{await session.detach()}
 });
}
