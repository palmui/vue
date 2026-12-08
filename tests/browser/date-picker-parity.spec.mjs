import {test,expect} from '@playwright/test';
test.use({timezoneId:'UTC',viewport:{width:1000,height:900}});
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/date-picker-parity.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});

for(const kind of ['date','calendar','time','period']){
 test('native and Vue '+kind+' fields match geometry and pixels',async({page})=>{
   for(const state of ['field','inline','popup','invalid']){
     if(state==='invalid'&&kind==='calendar')continue;
     const captures=[];
     for(const renderer of ['vanilla','vue']){
       await page.evaluate(({kind,renderer,state})=>window.mountParity(kind,renderer,state),{kind,renderer,state});
       const root=page.locator('#host .palm-ui-date-picker');
       await expect(root).toHaveCount(1);
       const input=root.getByRole('combobox');
       if(state==='popup'){
         await input.focus();await input.press('ArrowDown');
         await expect(root.getByRole('dialog')).toBeVisible();
       }else if(state==='invalid'){
         await input.fill('not a value');await input.press('Enter');
         await expect(input).toHaveAttribute('aria-invalid','true');
         await page.locator('#host').click({position:{x:1,y:1}});
       }
       const surface=state==='popup'?root.getByRole('dialog'):root;
       const box=await surface.boundingBox();
       expect(box).not.toBeNull();
       const png=await surface.screenshot({animations:'disabled',caret:'hide'});
       captures.push({box,png});
     }
     expect(captures[1].box,kind+' '+state+' geometry').toEqual(captures[0].box);
     expect(captures[1].png.equals(captures[0].png),kind+' '+state+' screenshot').toBe(true);
   }
   await page.evaluate(()=>window.releaseParity());
   await expect(page.locator('#host .palm-ui-date-picker')).toHaveCount(0);
 });
}
