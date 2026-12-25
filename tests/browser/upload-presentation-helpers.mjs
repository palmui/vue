import {expect} from './coverage-fixture.mjs';
export const modes=['field','dropzone','images'],themes=['midnight','paper'],colors=['none','active'];
export const file=async(page,mode,name,color='black')=>{
  if(mode!=='images')return {name:name+'.txt',mimeType:'text/plain',buffer:Buffer.from(name)};
  const png=await page.evaluate(color=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const context=canvas.getContext('2d');context.fillStyle=color;context.fillRect(0,0,64,64);
    return canvas.toDataURL('image/png').split(',')[1];
  },color);
  return {name:name+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
};
export async function ready(page,mode,theme,forcedColors,selection=false){
  await page.setViewportSize({width:800,height:800});
  await page.emulateMedia({forcedColors,reducedMotion:'reduce'});
  await page.goto('/tests/browser/upload-presentation.html?'+new URLSearchParams({mode,theme,...(selection?{selection:''}:{})}));
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  return page.getByRole('group',{name:'Upload'});
}
export async function tabTo(page,button){
  await page.locator('#before').focus();
  for(let i=0;i<16;i++){
    await page.keyboard.press('Tab');
    if(await button.evaluate(el=>document.activeElement===el))return;
  }
  throw Error('button could not be reached by Tab');
}
export async function launch(page,root){
  const button=root.getByRole('button',{name:'Загрузить',exact:true});
  await tabTo(page,button);await page.keyboard.press('Enter');
}
export async function comparePaint(page,before,after,threshold){
  return page.evaluate(async({before,after,threshold})=>{
    async function pixels(value){
      const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+value)).blob());
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
      return {width:image.width,height:image.height,pixels:ctx.getImageData(0,0,image.width,image.height).data};
    }
    const a=await pixels(before),b=await pixels(after);
    if(a.width!==b.width||a.height!==b.height)throw Error('capture dimensions changed');
    function luminance(data,i){return [0,1,2].reduce((sum,j)=>{const v=data[i+j]/255;return sum+(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)*[.2126,.7152,.0722][j]},0)}
    let changed=0,contrasting=0;
    for(let i=0;i<a.pixels.length;i+=4){
      if(![0,1,2].some(j=>a.pixels[i+j]!==b.pixels[i+j]))continue;
      changed++;const l1=luminance(a.pixels,i),l2=luminance(b.pixels,i);
      if((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)>=threshold)contrasting++;
    }
    return {changed,contrasting};
  },{before:before.toString('base64'),after:after.toString('base64'),threshold});
}
export async function statusPaint(page,status,label){
  await expect(status).toHaveText(label);
  const geo=await status.evaluate(el=>{
    const rect=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
    const fragments=[...range.getClientRects()];
    return {x:Math.floor(rect.x),y:Math.floor(rect.y),width:Math.ceil(rect.right)-Math.floor(rect.x),height:Math.ceil(rect.bottom)-Math.floor(rect.y),
      clip:getComputedStyle(el).clipPath,contained:fragments.length>0&&fragments.every(f=>f.x>=rect.x-1&&f.right<=rect.right+1&&f.y>=rect.y-1&&f.bottom<=rect.bottom+1)};
  });
  if(geo.clip!=='none'||geo.width<=1||geo.height<=1||!geo.contained)return {label,geo,contrasting:0};
  const clip={x:geo.x,y:geo.y,width:geo.width,height:geo.height};
  const actual=await page.screenshot({clip,animations:'disabled',caret:'hide'});
  const hidden=await page.screenshot({clip,animations:'disabled',caret:'hide',style:'[role=status]{visibility:hidden!important}'});
  return {label,geo,...await comparePaint(page,actual,hidden,4.5)};
}
export function readable(observations){
  for(const entry of observations){
    expect(entry.geo.clip,JSON.stringify(entry)).toBe('none');
    expect(entry.geo.contained,JSON.stringify(entry)).toBe(true);
    expect(entry.contrasting,JSON.stringify(entry)).toBeGreaterThan(10);
  }
}
export function rows(root,mode,name){
  return mode==='images'?root.locator('[data-upload-id][title="'+name+'.png"]'):root.locator('[data-upload-id]').filter({hasText:name+'.txt'});
}
