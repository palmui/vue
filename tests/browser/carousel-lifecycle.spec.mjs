import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/carousel-lifecycle.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});
async function slidePosition(page){
 return page.evaluate(()=>{
  const image=api.host.querySelector('.carousel__slide img[alt="A"]');
  const viewport=api.host.querySelector('.carousel__viewport');
  if(!image||!viewport)throw new Error('Missing carousel slide or viewport');
  return image.getBoundingClientRect().left-viewport.getBoundingClientRect().left;
 });
}
async function layout(page){
 return page.evaluate(()=>{
  const slide=api.host.querySelector('.carousel__slide img[alt="A"]')?.closest('.carousel__slide');
  const viewport=api.host.querySelector('.carousel__viewport');
  if(!slide||!viewport)throw new Error('Missing carousel slide or viewport');
  return {slideWidth:slide.getBoundingClientRect().width,viewportWidth:viewport.getBoundingClientRect().width};
 });
}
async function expectStationary(page){
 // Sample actual layout on consecutive frames; a single coordinate cannot
 // distinguish a stopped player from one that has not painted its next frame.
 const positions=await page.evaluate(async()=>{
  const image=api.host.querySelector('.carousel__slide img[alt="A"]');
  const viewport=api.host.querySelector('.carousel__viewport');
  if(!image||!viewport)throw new Error('Missing carousel slide or viewport');
  const positions=[];
  for(let i=0;i<12;i++){
   await new Promise(resolve=>requestAnimationFrame(resolve));
   positions.push(image.getBoundingClientRect().left-viewport.getBoundingClientRect().left);
  }
  return positions;
 });
 expect(Math.max(...positions)-Math.min(...positions)).toBeLessThanOrEqual(1);
}
test('equivalent slide updates preserve a manually paused carousel and its focused control',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>mountCarousel('document',{autoplay:true,autoplayMode:'continuous',counter:true,scrollSpeed:120,pauseOnHover:false,pauseOnFocus:false,pauseOnInteraction:false}));
 let destroyed=false;
 const button=page.getByRole('button',{name:'Pause continuous scrolling'});
 try{
  await expect(button).toBeVisible();
  const movingFrom=await slidePosition(page);
  await expect.poll(async()=>Math.abs(await slidePosition(page)-movingFrom)).toBeGreaterThan(4);
  await button.click();
  const play=page.getByRole('button',{name:'Play continuous scrolling'});
  await expect(play).toBeFocused();
  await expectStationary(page);
  await page.evaluate(()=>{window.original=api.host.querySelector('.carousel__play-pause');if(!window.original)throw Error('Missing live playback control');});
  const initialLayout=await layout(page);
  expect(initialLayout.viewportWidth).toBeGreaterThan(0);
  // First change only playback options and equivalent items. No resize can
  // explain movement here, so the existing stationary assertion is strict.
  await page.evaluate(()=>api.update({items:api.items.map(item=>({...item})),scrollSpeed:180}));
  await expect(play).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>api.host.querySelector('.carousel__play-pause')===window.original)).toBe(true);
  await expectStationary(page);
  // Outside arrows change the available slide width. Observe the actual
  // relayout before measuring motion, rather than counting a legitimate
  // resize-induced position correction as resumed autoplay.
  await page.evaluate(()=>api.update({items:api.items.map(item=>({...item})),arrowPosition:'outside',scrollSpeed:240}));
  await expect(page.locator('.palm-ui-carousel')).toHaveAttribute('data-arrow-position','outside');
  await expect.poll(async()=>{
   const state=await layout(page);
   return state.viewportWidth>0&&state.viewportWidth<initialLayout.viewportWidth-1
     &&Math.abs(state.slideWidth-state.viewportWidth)<=1;
  }).toBe(true);
  await expect(play).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>api.host.querySelector('.carousel__play-pause')===window.original)).toBe(true);
  await expectStationary(page);
  const pausedAt=await slidePosition(page);
  await play.click();
  await expect(button).toBeFocused();
  await expect.poll(async()=>Math.abs(await slidePosition(page)-pausedAt)).toBeGreaterThan(4);
  expect(await page.evaluate(()=>api.host.querySelector('.carousel__play-pause')===window.original)).toBe(true);
  await page.evaluate(()=>api.destroy());destroyed=true;
  await expect(page.locator('.palm-ui-carousel')).toHaveCount(0);
  expect(await page.evaluate(()=>!window.original.isConnected)).toBe(true);
 }finally{await page.evaluate(done=>{if(!done)api.destroy();delete window.original;},destroyed);}
});
for(const mode of ['document','open','closed']){
 test('required carousel rebuild restores lost owned focus in '+mode,async({page})=>{
  await page.evaluate(mode=>mountCarousel(mode),mode);
  let destroyed=false;
  try{
   await expect.poll(()=>page.evaluate(()=>api.ready())).toBe(true);
   expect(await page.evaluate(()=>api.host.querySelector('.palm-ui-carousel__title').textContent)).toBe('Alpha');
   const started=await page.evaluate(()=>{
    window.original=api.control();original.focus();return api.active()===original;
   });
   expect(started).toBe(true);
   await page.evaluate(()=>api.update({items:api.items.map(item=>({...item,title:item.title+' changed'}))}));
   await expect.poll(()=>page.evaluate(()=>api.ready()&&api.host.contains(api.active())&&api.active()!==original&&!original.isConnected)).toBe(true);
   expect(await page.evaluate(()=>api.host.querySelector('.palm-ui-carousel__title').textContent)).toBe('Alpha changed');
   await page.evaluate(()=>{api.sibling.focus();window.original=api.control();});
   await page.evaluate(()=>api.update({items:api.items}));
   await expect.poll(()=>page.evaluate(()=>api.ready()&&!original.isConnected)).toBe(true);
   expect(await page.evaluate(()=>api.active()===api.sibling)).toBe(true);
   expect(await page.evaluate(()=>api.host.querySelector('.palm-ui-carousel__title').textContent)).toBe('Alpha');
   const clean=await page.evaluate(()=>{
    const current=api.control(),root=api.host.querySelector('.palm-ui-carousel');
    api.destroy();
    return {owned:!!current&&!!root,detached:!current?.isConnected&&!root?.isConnected,host:api.host.childElementCount};
   });
   destroyed=true;
   expect(clean).toEqual({owned:true,detached:true,host:0});
  }finally{await page.evaluate(done=>{if(!done)api.destroy();delete window.original;},destroyed);}
 });
}
