import {test,expect} from './coverage-fixture.mjs';
const scenarios=[
 ['accept',{proposals:[['outer.txt']],requests:['outer.txt'],errors:['bad.png'],model:['outer.txt']}],
 ['reject',{proposals:[['outer.txt']],requests:[],errors:['bad.png'],model:[]}],
 ['partial',{proposals:[['outer.txt','second.txt']],requests:['second.txt'],errors:[],model:['second.txt']}],
 ['replacement',{proposals:[['outer.txt']],requests:[],errors:['bad.png'],model:['outer.txt']}],
 ['uncontrolled',{proposals:[['outer.txt']],requests:[],errors:['bad.png'],model:null}],
 ['unmount',{proposals:[['outer.txt']],requests:[],errors:['bad.png'],model:[]}],
 ['nested',{proposals:[['nested.txt']],requests:['nested.txt'],errors:['bad.png'],model:['outer.txt','nested.txt']}],
];
for(const [policy,expected] of scenarios){
 test('controlled auto-upload respects '+policy+' selection proposals',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/tests/browser/upload-proposals.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(policy=>window.mountUpload(policy),policy);
  try{
   await page.evaluate(()=>window.api.run());
   await expect.poll(()=>page.evaluate(()=>window.api.snapshot())).toEqual(expected);
   const identities=expected.requests.map(name=>({name,adopted:true,proposed:true}));
   const successful=expected.requests.map(name=>({name,response:name==='outer.txt'?'a':'b',adopted:true,proposed:true}));
   const replacement=policy==='replacement'?[{name:'outer.txt',content:'z',sameMetadata:true,sameObject:false}]:null;
   await expect.poll(()=>page.evaluate(()=>window.api.evidence())).toEqual({requests:identities,successes:successful,replacement});
   const host=page.locator('#host');
   if(policy==='unmount')await expect(host.getByRole('group')).toHaveCount(0);
   else {
    await expect(host.locator('[data-upload-id] .palm-ui-file-upload__filename')).toHaveText(expected.model??[]);
    for(const name of expected.requests){
     const row=host.locator('[data-upload-id]').filter({has:page.getByText(name,{exact:true})});
     await expect(row.getByRole('status')).toHaveText('Загружен');
    }
   }
   expect(errors).toEqual([]);
  }finally{await page.evaluate(()=>window.api.stop());}
 });
}
