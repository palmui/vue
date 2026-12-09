import { test, expect } from './coverage-fixture.mjs'

test.beforeEach(async({page})=>{
  await page.route('**/*.mp4*', route=>route.fulfill({status:404,body:''}))
  await page.route('https://i.ytimg.com/**', route=>route.fulfill({status:404,body:''}))
  await page.route('https://www.youtube-nocookie.com/**', route=>route.fulfill({contentType:'text/html',body:'<html>Video</html>'}))
  await page.goto('/tests/browser/media-video.html')
  await expect(page.locator('body')).toHaveAttribute('data-ready','true')
})

test('Vue embed uses the shared native player, retains it on presentation updates and unloads on stop',async({page})=>{
  await page.evaluate(()=>mountVideo('embed',{src:'/preview.mp4',title:'Preview',active:false,duration:62,showTitle:true}))
  await expect(page.locator('.palm-ui-video-embed__duration')).toHaveText('1:02')
  await expect(page.locator('video')).toHaveCount(0)
  await page.getByRole('button',{name:'Play video: Preview'}).press('Enter')
  await expect(page.locator('video')).toHaveAttribute('src','/preview.mp4')
  await expect(page.locator('.palm-ui-video-embed__player')).toHaveCount(1)
  await page.evaluate(()=>{window.original=document.querySelector('video');api.update({title:'Updated',ratio:'4:3'})})
  await expect(page.locator('video')).toHaveAttribute('aria-label','Updated')
  expect(await page.evaluate(()=>original===document.querySelector('video'))).toBe(true)
  expect(await page.evaluate(()=>api.events)).toEqual([['active',true],['play','file']])
  await page.evaluate(()=>api.update({active:false}))
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Play video: Updated'})).toBeVisible()
  await page.evaluate(()=>api.destroy())
  await expect(page.locator('figure')).toHaveCount(0)
})

test('controlled playlist proposes selection and tears down playback only after adoption',async({page})=>{
  await page.evaluate(()=>mountVideo('playlist',{items:[{id:'a',title:'Alpha',src:'/a.mp4'},{id:'b',title:'Beta',src:'/b.mp4'}],modelValue:'a'},false))
  await page.getByRole('button',{name:'Play video: Alpha'}).click()
  await expect(page.locator('video')).toHaveAttribute('src','/a.mp4')
  await page.locator('.palm-ui-video-playlist__row').filter({hasText:'Beta'}).click()
  await expect(page.locator('[aria-current="true"]')).toHaveText('Alpha')
  expect(await page.evaluate(()=>api.events)).toEqual([['selection','b']])
  await page.evaluate(()=>api.update({modelValue:'b'}))
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Play video: Beta'})).toBeVisible()
  await expect(page.locator('[aria-current="true"]')).toHaveText('Beta')
  await page.evaluate(()=>api.update({items:[],labels:{empty:'Nothing'}}))
  await expect(page.locator('.palm-ui-video-playlist__empty')).toHaveText('Nothing')
  await expect(page.locator('figure')).toHaveCount(0)
})

for(const variant of ['feature','embed','publication']){
  test('Vue card '+variant+' opens exactly one modal player and releases it on close',async({page})=>{
    await page.evaluate(variant=>mountVideo('card',{title:'Card video',src:'/preview.mp4',variant,playback:'dialog'}),variant)
    const trigger=page.locator('.palm-ui-video-card').getByRole('button')
    await trigger.press('Enter')
    await expect(page.getByRole('dialog',{name:'Card video'})).toBeVisible()
    await expect(page.locator('dialog[open] video')).toHaveCount(1)
    await expect(page.locator('video')).toHaveCount(1)
    await page.evaluate(()=>{window.original=document.querySelector('video');api.update({title:'Updated card'})})
    await expect(page.getByRole('dialog',{name:'Updated card'})).toBeVisible()
    expect(await page.evaluate(()=>original===document.querySelector('video'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(page.locator('video')).toHaveCount(0)
    await expect(page.locator('.palm-ui-video-card').getByRole('button')).toBeFocused()
    await page.evaluate(()=>api.destroy())
    await expect(page.locator('.palm-ui-video-card')).toHaveCount(0)
  })
}

for (const mode of ['open','closed']) {
 test('Vue video embed restores focus after playback and source changes in '+mode+' nested roots',async({page})=>{
  await page.evaluate(mode=>mountVideo('embed',{src:'https://youtu.be/jNQXAC9IVRw',title:'Preview',active:false},true,mode),mode);
  const play=()=>page.evaluate(()=>api.host.querySelector('.palm-ui-video-embed__play:not([inert])').click());
  const playerFocused=()=>page.evaluate(()=>api.root.activeElement?.localName==='iframe');
  const coverFocused=()=>page.evaluate(()=>api.root.activeElement===api.host.querySelector('.palm-ui-video-embed__play:not([inert])'));
  try{
   await play();await expect.poll(playerFocused).toBe(true);
   await page.evaluate(()=>api.update({active:false}));await expect.poll(coverFocused).toBe(true);
   await play();await expect.poll(playerFocused).toBe(true);
   await page.evaluate(()=>api.update({src:'https://youtu.be/dQw4w9WgXcQ'}));await expect.poll(coverFocused).toBe(true);
   await play();await expect.poll(playerFocused).toBe(true);
   await page.evaluate(()=>{api.sibling.focus();api.update({active:false})});
   await expect.poll(()=>page.evaluate(()=>api.root.activeElement===api.sibling)).toBe(true);
  }finally{await page.evaluate(()=>api.destroy());}
 });
 test('Vue playlist restores focus after row reorder, removal and empty state in '+mode+' nested roots',async({page})=>{
  const items=[{id:'a',title:'Alpha',src:'/a.mp4'},{id:'b',title:'Beta',src:'/b.mp4'}];
  await page.evaluate(([items,mode])=>mountVideo('playlist',{items,defaultValue:'b'},true,mode),[items,mode]);
  try{
   await page.evaluate(()=>{window.originalRow=api.host.querySelectorAll('.palm-ui-video-playlist__row')[1];window.originalRow.focus()});
   await page.evaluate(items=>api.update({items:[...items].reverse()}),items);
   await expect.poll(()=>page.evaluate(()=>api.root.activeElement===window.originalRow&&api.host.querySelector('.palm-ui-video-playlist__row')===window.originalRow)).toBe(true);
   await page.evaluate(items=>api.update({items:[items[0]]}),items);
   await expect.poll(()=>page.evaluate(()=>api.root.activeElement===api.host.querySelector('.palm-ui-video-playlist__row'))).toBe(true);
   await page.evaluate(()=>api.update({items:[]}));
   await expect.poll(()=>page.evaluate(()=>api.root.activeElement===api.host.querySelector('h2'))).toBe(true);
   await page.evaluate(items=>{api.sibling.focus();api.update({items})},items);
   await expect.poll(()=>page.evaluate(()=>api.root.activeElement===api.sibling)).toBe(true);
  }finally{await page.evaluate(()=>{api.destroy();delete window.originalRow});}
 });
}
