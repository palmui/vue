import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/media-images.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue image reveal shares modality and safe-source handling',async({page})=>{
 const button=page.getByRole('button',{name:'Color Image'}),images=button.locator('img');
 await expect(images).toHaveCount(2);
 await button.dispatchEvent('pointerenter',{pointerType:'touch',buttons:0});await expect(button).not.toHaveAttribute('data-preview');
 await button.dispatchEvent('pointerenter',{pointerType:'pen',buttons:1});await expect(button).not.toHaveAttribute('data-preview');
 await button.dispatchEvent('pointerenter',{pointerType:'mouse',buttons:0});await expect(button).toHaveAttribute('data-preview','true');
 await expect.poll(()=>images.evaluateAll(nodes=>nodes.map(img=>[img.complete,img.naturalWidth,img.naturalHeight]))).toEqual([[true,100,100],[true,100,100]]);
 await button.dispatchEvent('pointercancel',{pointerType:'mouse'});await expect(button).not.toHaveAttribute('data-preview');
 await button.focus();await page.keyboard.press('Space');await expect(button).toHaveAttribute('aria-pressed','true');
 const old=await images.first().elementHandle();
 try{
  await page.evaluate(()=>window.api.source(window.api.src+'#changed'));
  await expect(button).toHaveAttribute('aria-pressed','false');
  await expect(images.first()).toHaveAttribute('src',await page.evaluate(()=>window.api.src+'#changed'));
  expect(await old.evaluate(el=>el.isConnected)).toBe(false);
  await old.evaluate(el=>el.dispatchEvent(new Event('error')));
  await expect(button).not.toHaveAttribute('data-fallback');
  await expect(images).toHaveCount(2);
  await page.evaluate(()=>window.api.source('javascript:alert(1)'));
  await expect(button).toHaveAttribute('data-fallback','true');await expect(images).toHaveCount(0);await expect(button).toHaveAttribute('aria-pressed','false');
  await page.evaluate(()=>window.api.source(window.api.src));
  await button.dispatchEvent('pointerenter',{pointerType:'mouse',buttons:0});
  await expect.poll(()=>images.evaluateAll(nodes=>nodes.map(img=>[img.complete,img.naturalWidth,img.naturalHeight]))).toEqual([[true,100,100],[true,100,100]]);
  await expect(button).not.toHaveAttribute('data-fallback');
 }finally{await old.dispose();}
});
test('Vue gallery uses shared keyboard navigation and controlled selection',async({page})=>{
 const root=page.locator('.palm-ui-expanding-gallery'),a=page.getByRole('button',{name:'Alpha'}),b=page.getByRole('button',{name:'Beta'});
 const read=()=>page.evaluate(()=>({selected:window.api.selected.value,events:window.api.events}));
 await expect(a).toHaveAttribute('aria-pressed','true');expect(await read()).toEqual({selected:'a',events:[]});
 const original=await root.evaluateHandle(node=>[...node.querySelectorAll('button')]);
 try{
  await a.focus();await page.keyboard.press('ArrowRight');await expect(b).toBeFocused();await expect(b).toHaveAttribute('aria-pressed','true');await expect(b).toHaveAccessibleDescription('Second panel');
  expect(await read()).toEqual({selected:'b',events:['b']});
  await page.evaluate(()=>window.api.allow(false));await page.keyboard.press('Home');await expect(a).toBeFocused();await expect(b).toHaveAttribute('aria-pressed','true');
  expect(await read()).toEqual({selected:'b',events:['b','a']});
  await b.focus();
  await page.evaluate(()=>window.api.reorder());
  expect(await root.evaluate((el,nodes)=>[...el.querySelectorAll('button')].map((button,i)=>button===nodes[1-i]),original)).toEqual([true,true]);
  await expect(b).toBeFocused();await expect(b).toHaveAccessibleDescription('Second panel');
  await page.evaluate(()=>window.api.allow(true));
  await b.press('End');await expect(a).toBeFocused();await expect(a).toHaveAttribute('aria-pressed','true');await expect(a).toHaveAccessibleDescription('First panel');
  expect(await read()).toEqual({selected:'a',events:['b','a','a']});
  await page.evaluate(()=>window.api.unmount());
  await expect(root).toHaveCount(0);
  expect(await original.evaluate(nodes=>nodes.every(node=>!node.isConnected))).toBe(true);
  await original.evaluate(nodes=>nodes[1].click());
  expect(await read()).toEqual({selected:'a',events:['b','a','a']});
 }finally{await original.dispose();}
});
