import {test,expect} from './coverage-fixture.mjs';
const scenarios=[
 ['accept',{proposals:[['outer.txt']],requests:['outer.txt'],errors:['bad.png'],model:['outer.txt']}],
 ['reject',{proposals:[['outer.txt']],requests:[],errors:['bad.png'],model:[]}],
 ['partial',{proposals:[['outer.txt','second.txt']],requests:['second.txt'],errors:[],model:['second.txt']}],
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
   expect(await page.evaluate(()=>window.api.run())).toEqual(expected);
   expect(errors).toEqual([]);
  }finally{await page.evaluate(()=>window.api.stop());}
 });
}
