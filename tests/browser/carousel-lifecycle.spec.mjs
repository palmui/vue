import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/carousel-lifecycle.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});
test('equivalent slide updates preserve a manually paused carousel and its focused control',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>mountCarousel('document',{autoplay:true,autoplayMode:'continuous',counter:true,scrollSpeed:1}));
 let destroyed=false;
 const button=page.getByRole('button',{name:'Pause continuous scrolling'});
 try{
  await button.click();
  const play=page.getByRole('button',{name:'Play continuous scrolling'});
  await expect(play).toBeFocused();
  await page.evaluate(()=>{window.original=api.host.querySelector('.carousel__play-pause');if(!window.original)throw Error('Missing live playback control');});
  await page.evaluate(()=>api.update({items:api.items.map(item=>({...item})),arrowPosition:'outside',scrollSpeed:2}));
  await expect(play).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>api.host.querySelector('.carousel__play-pause')===window.original)).toBe(true);
  await expect(page.locator('.palm-ui-carousel')).toHaveAttribute('data-arrow-position','outside');
  await play.click();
  await expect(button).toBeFocused();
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
