import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
test.use({timezoneId:'UTC',viewport:{width:1000,height:900}});
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/date-picker-parity.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});

for(const kind of ['date','calendar','time','period']){
 test('native and Vue '+kind+' fields match geometry and pixels',async({page},testInfo)=>{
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
       const presentation=await surface.evaluate(element=>{
         const properties=['display','position','box-sizing','font-family','font-size','font-weight','line-height','color','background-color','border-top-color','border-top-width','border-radius','padding-top','padding-left','opacity','outline-style','outline-color','box-shadow','transform'];
         const root=element.getBoundingClientRect();
         return [element,...element.querySelectorAll('*')].map(node=>{
           const box=node.getBoundingClientRect(),style=getComputedStyle(node);
           return {tag:node.localName,className:node.getAttribute('class'),role:node.getAttribute('role'),
             text:node.childElementCount===0?node.textContent:undefined,
             value:node instanceof HTMLInputElement?node.value:undefined,
             focused:node===document.activeElement,
             box:[box.x-root.x,box.y-root.y,box.width,box.height],
             style:Object.fromEntries(properties.map(name=>[name,style.getPropertyValue(name)]))};
         });
       });
       captures.push({box,png,presentation});
     }
     // Keep the original strict checks. Retain the actual pair and DOM/style
     // evidence before throwing so the failed CI can be diagnosed precisely.
     if(JSON.stringify(captures[1].box)!==JSON.stringify(captures[0].box)||!captures[1].png.equals(captures[0].png)){
       for(const [index,renderer] of ['vanilla','vue'].entries()){
         const {box,png,presentation}=captures[index];
         await writeFile(testInfo.outputPath(kind+'-'+state+'-'+renderer+'.png'),png);
         await writeFile(testInfo.outputPath(kind+'-'+state+'-'+renderer+'.json'),JSON.stringify({box,presentation},null,2));
       }
       const left=JSON.stringify(captures[0].presentation),right=JSON.stringify(captures[1].presentation);
       console.log('Date picker parity evidence:',JSON.stringify({kind,state,presentationEqual:left===right}));
     }
     expect(captures[1].box,kind+' '+state+' geometry').toEqual(captures[0].box);
     expect(captures[1].png.equals(captures[0].png),kind+' '+state+' screenshot').toBe(true);
   }
   await page.evaluate(()=>window.releaseParity());
   await expect(page.locator('#host .palm-ui-date-picker')).toHaveCount(0);
 });
}
