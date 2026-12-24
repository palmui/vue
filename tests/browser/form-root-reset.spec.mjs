import {test,expect} from './coverage-fixture.mjs';

for(const scenario of ['open','closed','same-root','direct-open','direct-closed','stationary']){
 test('Vue CurrencyInput follows the reset owner: '+scenario,async({page})=>{
  await page.goto('/tests/browser/form-root-reset.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(scenario=>window.mountCurrencyReset(scenario),scenario);
  await page.keyboard.press('ArrowUp');
  await page.evaluate(()=>window.rootReset.relocate());
  const read=()=>page.evaluate(()=>window.rootReset.read());
  const clickReset=async()=>{const p=await page.evaluate(()=>{const r=window.rootReset.reset.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});await page.mouse.click(p.x,p.y);};
  try{
   const edited={owner:true,old:null,retained:true,model:2,visible:'edited',payload:'2',changes:[2],resets:[],submissions:[]};
   expect(await read()).toEqual(edited);
   await page.evaluate(()=>window.rootReset.original.reset());
   await page.evaluate(()=>new Promise(r=>setTimeout(r,25)));
   expect(await read()).toEqual(edited);
   await page.evaluate(()=>window.rootReset.next.addEventListener('reset',e=>e.preventDefault(),{once:true}));
   await clickReset();
   await page.evaluate(()=>new Promise(r=>setTimeout(r,25)));
   expect(await read()).toEqual({...edited,resets:[true]});
   await clickReset();
   const baseline={...edited,model:1,visible:'baseline',payload:'1',changes:[2,1],resets:[true,true]};
   await expect.poll(read).toEqual(baseline);
   await page.evaluate(()=>window.rootReset.submit.click());
   expect(await read()).toEqual({...baseline,submissions:['1']});
   await page.evaluate(()=>{window.rootReset.next.reset();window.rootReset.increment();});
   await expect.poll(read).toEqual({...edited,changes:[2,1],resets:[true,true,true],submissions:['1']});
  }finally{await page.evaluate(()=>window.rootReset.destroy());}
 });
}
