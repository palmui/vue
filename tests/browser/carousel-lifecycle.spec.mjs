import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/carousel-lifecycle.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
});
test('equivalent slide updates preserve a manually paused carousel and its focused control',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>mountCarousel('document',{autoplay:true,autoplayMode:'continuous',counter:true,scrollSpeed:1}));
 const button=page.getByRole('button',{name:'Pause continuous scrolling'});
 try{
  await button.click();
  const play=page.getByRole('button',{name:'Play continuous scrolling'});
  await expect(play).toBeFocused();
  await page.evaluate(()=>{window.original=api.host.querySelector('.carousel__play-pause');});
  await page.evaluate(()=>api.update({items:api.items.map(item=>({...item})),arrowPosition:'outside',scrollSpeed:2}));
  await expect(play).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>api.host.querySelector('.carousel__play-pause')===window.original)).toBe(true);
  await expect(page.locator('.palm-ui-carousel')).toHaveAttribute('data-arrow-position','outside');
 }finally{await page.evaluate(()=>{api.destroy();delete window.original;});}
});
for(const mode of ['document','open','closed']){
 test('required carousel rebuild restores lost owned focus in '+mode,async({page})=>{
  await page.evaluate(mode=>mountCarousel(mode),mode);
  try{
   await expect.poll(()=>page.evaluate(()=>api.ready())).toBe(true);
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
  }finally{await page.evaluate(()=>{api.destroy();delete window.original;});}
 });
}
