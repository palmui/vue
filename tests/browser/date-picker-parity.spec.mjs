import {test,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';

// Compare decoded RGBA pixels, not the PNG encoding. Chromium can round
// antialiased edge channels by one level when an otherwise identical native
// field is placed under Vue's display:contents host. The archived failing
// captures had at most 14 such pixels (0.0491%) and identical geometry/CSS.
// Reject every larger channel difference and any wider spread of rounding.
async function comparePixels(page,left,right){
 return page.evaluate(async({left,right})=>{
   async function decode(data){
     const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob(),{colorSpaceConversion:'none'});
     try{
       const canvas=document.createElement('canvas');
       canvas.width=image.width;canvas.height=image.height;
       const context=canvas.getContext('2d',{willReadFrequently:true});
       if(!context)throw new Error('Canvas 2D context unavailable');
       context.drawImage(image,0,0);
       return context.getImageData(0,0,canvas.width,canvas.height);
     }finally{image.close();}
   }
   const [a,b]=await Promise.all([decode(left),decode(right)]);
   if(a.width!==b.width||a.height!==b.height)return {sameSize:false,differentPixels:0,ratio:1,maxChannelDifference:255};
   let differentPixels=0,maxChannelDifference=0;
   for(let i=0;i<a.data.length;i+=4){
     let difference=0;
     for(let c=0;c<4;c++)difference=Math.max(difference,Math.abs(a.data[i+c]-b.data[i+c]));
     if(difference)differentPixels++;
     maxChannelDifference=Math.max(maxChannelDifference,difference);
   }
   return {sameSize:true,differentPixels,ratio:differentPixels/(a.width*a.height),maxChannelDifference};
 },{left:left.toString('base64'),right:right.toString('base64')});
}

test.use({timezoneId:'UTC',viewport:{width:1000,height:900}});
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/date-picker-parity.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});

test('pixel comparison detects isolated channels, alpha and unequal image dimensions',async({page})=>{
 // Use explicit RGBA sample data and independently stated expected differences.
 // Opaque RGB pixels avoid premultiplied-alpha rounding in canvas decoding.
 const png=async(width,height,pixels)=>Buffer.from(await page.evaluate(({width,height,pixels})=>{
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');
  if(!context)throw Error('Canvas 2D context unavailable');
  context.putImageData(new ImageData(Uint8ClampedArray.from(pixels),width,height),0,0);
  return canvas.toDataURL('image/png').split(',')[1];
 },{width,height,pixels}),'base64');
 const base=await png(2,1,[0,0,0,255,255,255,255,255]);
 const red=await png(2,1,[1,0,0,255,255,255,255,255]);
 const channels=await png(2,1,[0,2,7,255,255,254,255,255]);
 const alpha=await png(2,1,[0,0,0,0,255,255,255,255]);
 const short=await png(1,1,[0,0,0,255]);
 expect(await comparePixels(page,base,base)).toEqual({sameSize:true,differentPixels:0,ratio:0,maxChannelDifference:0});
 expect(await comparePixels(page,base,red)).toEqual({sameSize:true,differentPixels:1,ratio:.5,maxChannelDifference:1});
 expect(await comparePixels(page,base,channels)).toEqual({sameSize:true,differentPixels:2,ratio:1,maxChannelDifference:7});
 expect(await comparePixels(page,base,alpha)).toEqual({sameSize:true,differentPixels:1,ratio:.5,maxChannelDifference:255});
 expect(await comparePixels(page,base,short)).toEqual({sameSize:false,differentPixels:0,ratio:1,maxChannelDifference:255});
});

for(const kind of ['date','calendar','time','period','datetime-wheel','datetime-calendar']){
 for(const state of ['field','inline','popup','invalid']){
  if(state==='invalid'&&kind==='calendar')continue;
  test('native and Vue '+kind+' '+state+' match geometry and pixels',async({page},testInfo)=>{
     const captures=[];
     for(const renderer of ['vanilla','vue']){
       await page.mouse.move(900,850);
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
       // Identical pointer/focus states in each capture. Wait for the
       // anchor positioner and any ResizeObserver updates to settle.
       await page.mouse.move(900,850);
       await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
       const surface=state==='popup'?root.getByRole('dialog'):root;
       const box=await surface.boundingBox();
       expect(box).not.toBeNull();
       expect(box.width).toBeGreaterThan(0);expect(box.height).toBeGreaterThan(0);
       await expect(surface).toBeVisible();
       const png=await surface.screenshot({animations:'disabled',caret:'hide'});
       expect(png.length).toBeGreaterThan(0);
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
     const pixels=await comparePixels(page,captures[0].png,captures[1].png);
     const geometryEqual=JSON.stringify(captures[1].box)===JSON.stringify(captures[0].box);
     const presentationEqual=JSON.stringify(captures[1].presentation)===JSON.stringify(captures[0].presentation);
     const pixelMatch=pixels.sameSize&&pixels.maxChannelDifference<=1&&pixels.ratio<=0.001;
     console.log('Date picker parity:',JSON.stringify({kind,state,geometryEqual,presentationEqual,...pixels}));
     if(!geometryEqual||!presentationEqual||!pixelMatch){
       for(const [index,renderer] of ['vanilla','vue'].entries()){
         const {box,png,presentation}=captures[index];
         await writeFile(testInfo.outputPath(kind+'-'+state+'-'+renderer+'.png'),png);
         await writeFile(testInfo.outputPath(kind+'-'+state+'-'+renderer+'.json'),JSON.stringify({box,presentation,pixels},null,2));
       }
     }
     expect(captures[1].box,kind+' '+state+' geometry').toEqual(captures[0].box);
     expect(captures[1].presentation,kind+' '+state+' DOM/style presentation').toEqual(captures[0].presentation);
     expect(pixels.sameSize,kind+' '+state+' screenshot size').toBe(true);
     expect(pixels.maxChannelDifference,kind+' '+state+' maximum RGBA channel difference').toBeLessThanOrEqual(1);
     expect(pixels.ratio,kind+' '+state+' affected pixel ratio').toBeLessThanOrEqual(0.001);
   await page.evaluate(()=>window.releaseParity());
   await expect(page.locator('#host .palm-ui-date-picker')).toHaveCount(0);
  });
 }
}
