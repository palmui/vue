import {test,expect} from './coverage-fixture.mjs';

test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/menu-lifecycle.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});

async function withProbe(page,scenario,check){
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.evaluate(input=>window.mountMenuProbe(input),scenario);
 try{await check(()=>page.evaluate(()=>window.probe.read()));}
 finally{await page.evaluate(()=>window.probe?.destroy());}
 expect(errors).toEqual([]);
}

for(const mode of ['document','open','closed']){
 for(const action of ['normal','close','switch','remove','disable','destroy']){
  test('Vue menu preparation respects '+action+' in '+mode,async({page})=>{
   await withProbe(page,{kind:'menu',mode,stage:'groups',action},async read=>{
    const opened=await page.evaluate(()=>{window.probe.arm();return window.probe.open();});
    expect(opened).toBe(action==='normal');
    await expect.poll(read).toMatchObject({entered:1,events:[],anchor:action==='normal'?'A':action==='switch'?'B':null,
     open:action==='normal'||action==='switch',dead:action==='destroy'});
    if(action==='normal'||action==='switch')await expect.poll(read).toMatchObject({focus:action==='switch'?'Other action':'Old action'});
   });
  });
 }
 for(const action of ['normal','replace','disable','close','switch','remove','destroy']){
  test('Vue menu selection respects '+action+' from restored focus in '+mode,async({page})=>{
   await withProbe(page,{kind:'menu',mode,stage:'select',action},async read=>{
    expect(await page.evaluate(()=>window.probe.open())).toBe(true);
    await expect.poll(read).toMatchObject({open:true,anchor:'A',focus:'Old action'});
    await page.evaluate(()=>window.probe.select());
    await expect.poll(read).toMatchObject({entered:1,open:action==='switch',anchor:action==='switch'?'B':null,
     events:action==='normal'?[['old','A']]:[],dead:action==='destroy'});
    if(action==='switch')await expect.poll(read).toMatchObject({focus:'Other action'});
    if(action==='replace'){
     expect(await page.evaluate(()=>window.probe.open())).toBe(true);
     await expect.poll(read).toMatchObject({open:true,items:['New action'],focus:'New action'});
    }
   });
  });
 }
 for(const stage of ['select','stale']){
  for(const action of stage==='select'?['normal','replace','remove','policy','sort']:['replace','remove','policy','sort']){
   test('Vue table '+stage+' respects '+action+' in '+mode,async({page})=>{
    await withProbe(page,{kind:'table',mode,stage,action},async read=>{
     await page.evaluate(()=>window.probe.open());
     await expect.poll(read).toMatchObject({open:true,expanded:'true',items:['Act old'],focus:'Act old'});
     await page.evaluate(stage=>window.probe[stage](),stage);
     const expectedRows=action==='replace'?['new','other']:action==='remove'?['other']:action==='sort'?['other','old']:['old','other'];
     await expect.poll(read).toMatchObject({entered:1,open:false,expanded:action==='remove'?null:'false',
      rows:expectedRows,events:action==='normal'?[[1,'old','old']]:[]});
     if(action==='remove')return;
     await page.evaluate(()=>window.probe.open());
     const label=action==='replace'?'Act new':action==='policy'?'Updated old':'Act old';
     await expect.poll(read).toMatchObject({open:true,expanded:'true',items:[label],focus:label});
    });
   });
  }
 }
}
