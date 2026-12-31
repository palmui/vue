import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/audit-shadow.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test.afterEach(async({page})=>{await page.evaluate(()=>window.destroyProbe?.());});

const expanded=(page,selector)=>page.evaluate(selector=>window.probe.find(selector)?.getAttribute('aria-expanded'),selector);
const inside=async(page,selector)=>page.evaluate(async selector=>{const p=window.probe;p.pointer(p.find(selector));await p.settle()},selector);

async function searchGeometry(page){
 return page.evaluate(()=>{
  const p=window.probe,input=p.find('input'),panel=p.find('.palm-ui-search-input__dropdown');
  if(!input||!panel?.matches(':popover-open'))return null;
  const anchor=input.getBoundingClientRect(),popup=panel.getBoundingClientRect();
  if(!anchor.height||!popup.height||!popup.width)return null;
  return {anchorBottom:anchor.bottom,popupTop:popup.top,scroll:p.scroll.scrollTop};
 });
}
async function scrollSearchAndVerifyAlignment(page){
 // Observe real painted geometry, not the value assigned to an inline style.
 // The fixture leaves enough space below the input for the popup to stay below it.
 await expect.poll(async()=>{
  const geometry=await searchGeometry(page);
  return geometry!==null&&geometry.popupTop>=geometry.anchorBottom-1&&geometry.popupTop-geometry.anchorBottom<=24;
 }).toBe(true);
 const before=await searchGeometry(page);
 const target=before.scroll===0?30:0;
 const delta=target-before.scroll;
 expect(Math.abs(delta)).toBeGreaterThan(10);
 await page.evaluate(target=>{window.probe.scroll.scrollTop=target},target);
 await expect.poll(async()=>{
  const after=await searchGeometry(page);
  return after!==null&&Math.abs(after.scroll-target)<=1
   &&Math.abs(after.anchorBottom-before.anchorBottom+delta)<=1
   &&Math.abs(after.popupTop-before.popupTop+delta)<=1;
 }).toBe(true);
}

for(const mode of ['open','closed']){
 const mount=(page,kind)=>page.evaluate(([kind,mode])=>window.mountProbe(kind,mode),[kind,mode]);
 test('OTP stays editable when the focused slot is removed in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'otp');
  await page.evaluate(()=>window.probe.focus('input'));
  await page.keyboard.press('End');
  const activeSlot=()=>page.evaluate(()=>window.probe.root.activeElement?.dataset.index);
  expect(await activeSlot()).toBe('3');
  await page.evaluate(()=>window.probe.setOtpLength(3));
  expect(await activeSlot()).toBe('2');
  await page.keyboard.type('9');
  expect(await page.evaluate(()=>window.probe.value())).toBe('129');
 });
 test('OTP respects focus moved by the parent on truncation in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'otp');
  await page.evaluate(()=>{
   const p=window.probe;
   p.focus('input');
   p.setOtpLength(3,p.focusSibling);
  });
  expect(await page.evaluate(()=>window.probe.value())).toBe('123');
  expect(await page.evaluate(()=>window.probe.root.activeElement===window.probe.sibling)).toBe(true);
 });
 test('Password visibility preserves the editing position in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'password');
  const toggle=await page.evaluate(()=>{
   const input=window.probe.find('input');
   input.focus();
   input.setSelectionRange(1,2);
   const rect=window.probe.find('button[aria-pressed]').getBoundingClientRect();
   return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
  });
  await page.mouse.click(toggle.x,toggle.y);
  expect(await page.evaluate(()=>window.probe.find('input').type)).toBe('text');
  await page.keyboard.type('X');
  expect(await page.evaluate(()=>window.probe.value())).toBe('aXc');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  expect(await page.evaluate(()=>window.probe.root.activeElement?.getAttribute('aria-pressed'))).toBe('false');
 });
 test('Vue search popup retains internal pointer and focus interactions in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'search');await page.evaluate(()=>window.probe.focus('input'));
  const opened=()=>page.evaluate(()=>Boolean(window.probe.find('.palm-ui-search-input__dropdown')?.matches(':popover-open')));
  await expect.poll(opened).toBe(true);
  await inside(page,'input');await expect.poll(opened).toBe(true);
  await inside(page,'#result');await page.evaluate(()=>window.probe.focus('#result'));await expect.poll(opened).toBe(true);
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe(false);
  await page.evaluate(()=>{window.probe.focus('input');window.probe.click('input')});await expect.poll(opened).toBe(true);
  await page.evaluate(()=>window.probe.outside());await expect.poll(opened).toBe(false);
 });
 test('Vue email suggestions accept an internal option click in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'email');await page.evaluate(()=>window.probe.focus('input'));
  const opened=()=>expanded(page,'input[role=combobox]');await expect.poll(opened).toBe('true');
  await inside(page,'input');await expect.poll(opened).toBe('true');
  await inside(page,'[role=option]');await expect.poll(opened).toBe('true');
  // A synthetic HTMLElement.click() skips hit testing and the native pointer/focus sequence.
  // Read the coordinates from the retained shadow root, then click through Playwright.
  await expect.poll(()=>page.evaluate(()=>Boolean(window.probe.find('[role=option]')?.closest('[popover]')?.matches(':popover-open')))).toBe(true);
  const target=await page.evaluate(()=>{
   const option=[...window.probe.host.querySelectorAll('[role=option]')].find(row=>row.textContent.trim()==='Case@example.com');
   if(!option)throw new Error('Expected email suggestion is missing');
   const rect=option.getBoundingClientRect();
   return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,width:rect.width,height:rect.height};
  });
  expect(target.width).toBeGreaterThan(0);expect(target.height).toBeGreaterThan(0);
  await page.mouse.click(target.x,target.y);
  await expect.poll(()=>page.evaluate(()=>({model:window.probe.value(),display:window.probe.find('input[role=combobox]')?.value}))).toEqual({model:'Case@example.com',display:'Case@example.com'});
  await expect.poll(opened).toBe('false');
  await page.evaluate(()=>window.probe.type('input','Other@ex'));await expect.poll(opened).toBe('true');
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe('false');
 });
 test('Vue dropdown preserves keyboard focus and outside dismissal in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'menu');await page.evaluate(()=>window.probe.click('button[aria-haspopup=menu]'));
  const opened=()=>expanded(page,'button[aria-haspopup=menu]');
  const focused=()=>page.evaluate(()=>window.probe.root.activeElement?.textContent?.trim());
  await expect.poll(opened).toBe('true');await expect.poll(focused).toBe('One');
  await inside(page,'[role=menuitem]');await expect.poll(opened).toBe('true');
  await page.keyboard.press('ArrowDown');await expect.poll(focused).toBe('Two');
  await page.evaluate(()=>window.probe.disableSecond());await expect.poll(focused).toBe('One');
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe('false');
  await page.evaluate(()=>window.probe.click('button[aria-haspopup=menu]'));await expect.poll(opened).toBe('true');
  await page.keyboard.press('Escape');await expect.poll(opened).toBe('false');await expect.poll(focused).toBe('Menu');
 });
 test('Vue responsive navigation does not dismiss for internal pointer events in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'nav');
  const opened=()=>expanded(page,'.palm-ui-nav-menu__toggle');await expect.poll(opened).toBe('true');
  await inside(page,'.palm-ui-nav-mobile-inline');await expect.poll(opened).toBe('true');
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe('false');
 });
 test('Vue tabs and tree retain root-local keyboard focus in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'tabs');await page.evaluate(()=>window.probe.focus('input'));
  await page.evaluate(()=>window.probe.setValue('b'));
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement?.getAttribute('data-value'))).toBe('b');
  await mount(page,'tree');await page.evaluate(()=>window.probe.focus('[data-tree-key="p"] [role="treeitem"]'));
  await page.keyboard.press('ArrowDown');
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement?.closest('[data-tree-key]')?.getAttribute('data-tree-key'))).toBe('c');
  await page.evaluate(()=>window.probe.setExpanded([]));
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement?.closest('[data-tree-key]')?.getAttribute('data-tree-key'))).toBe('p');
 });
 test('Vue pagination restores focus when the next button becomes disabled in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'pagination');await page.evaluate(()=>{window.probe.focus('button[data-direction=next]');window.probe.click('button[data-direction=next]')});
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement?.getAttribute('aria-current'))).toBe('page');
  await expect.poll(()=>page.evaluate(()=>window.probe.value())).toBe(12);
 });
 test('Vue filters keep the editor active and dismiss outside in '+mode+' nested shadow roots',async({page})=>{
  await mount(page,'filters');
  await page.evaluate(()=>{const p=window.probe;[...p.host.querySelectorAll('button')].find(e=>e.textContent.trim()==='Add'||e.getAttribute('aria-label')==='Add').click()});
  const opened=()=>page.evaluate(()=>Boolean(window.probe.find('.palm-ui-data-filters__popup')?.matches(':popover-open')));
  await expect.poll(opened).toBe(true);
  await inside(page,'.palm-ui-data-filters__popup');await expect.poll(opened).toBe(true);
  await page.evaluate(()=>{const p=window.probe;[...p.host.querySelectorAll('button')].find(e=>e.textContent.trim()==='Title').click()});
  await expect.poll(()=>page.evaluate(()=>Boolean(window.probe.find('.palm-ui-data-filters__popup input')))).toBe(true);
  await inside(page,'.palm-ui-data-filters__popup input');await expect.poll(opened).toBe(true);
  await page.evaluate(()=>window.probe.outside());await expect.poll(opened).toBe(false);
 });
}

test('Vue search popup follows closed-root scrolling and releases all shadow scroll subscriptions',async({page,context,browserName})=>{
 test.skip(browserName !== 'chromium', 'CDP listener inspection is specific to Chromium');
 const session=await context.newCDPSession(page);
 const rootCounts=async()=>{
  const counts=[];
  for(const expression of ['window.probe.root','window.probe.enclosing','window.probe.root.host','window.probe.enclosing.host','document','window']){
   const {result}=await session.send('Runtime.evaluate',{expression,objectGroup:'shadow-lifecycle'});
   try {
    const {listeners}=await session.send('DOMDebugger.getEventListeners',{objectId:result.objectId});
    counts.push(Object.fromEntries(['pointerdown','focusin','scroll','resize'].map(type=>[type,listeners.filter(listener=>listener.type===type).length])));
   }finally{await session.send('Runtime.releaseObjectGroup',{objectGroup:'shadow-lifecycle'});}
  }
  return counts;
 };
 try{
  await page.evaluate(()=>window.mountProbe('search','closed',true));
  const baseline=await rootCounts();
  for(let i=0;i<4;i++){
   await page.evaluate(()=>{window.probe.focus('input');window.probe.click('input')});
   const opened=()=>page.evaluate(()=>Boolean(window.probe.find('.palm-ui-search-input__dropdown')?.matches(':popover-open')));
   await expect.poll(opened).toBe(true);
   await scrollSearchAndVerifyAlignment(page);
   expect((await rootCounts())[0].scroll).toBeGreaterThan(baseline[0].scroll);
   await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe(false);
   await expect.poll(rootCounts).toEqual(baseline);
  }
  // Retain references solely to measure explicit teardown, not to infer GC.
  await page.evaluate(async()=>{window.probe.focus('input');window.probe.click('input');await window.probe.settle();window.retainedProbe=window.probe;window.destroyProbe();window.probe=window.retainedProbe;});
  expect(await rootCounts()).toEqual(baseline);
  await page.evaluate(()=>{delete window.probe;delete window.retainedProbe});
 }finally{await session.detach();}
});

for (const mode of ['open','closed']) {
 test('Vue link preview retains internal focus and restores the visible opener in '+mode+' nested roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('link',mode),mode);
  const expanded=()=>page.evaluate(()=>window.probe.find('.palm-ui-link-preview__trigger')?.getAttribute('aria-expanded'));
  const anchor='a.palm-ui-link',trigger='.palm-ui-link-preview__trigger',copy='.palm-ui-link-preview__copy';
  // Desktop intentionally hides the touch trigger. Exercise the real
  // keyboard path rather than clicking a non-rendered button.
  await page.evaluate(selector=>window.probe.focus(selector),anchor);
  await expect.poll(expanded).toBe('true');
  await page.evaluate(selector=>{const p=window.probe;p.pointer(p.find(selector));p.focus(selector)},copy);
  await expect.poll(expanded).toBe('true');
  await expect.poll(()=>page.evaluate(selector=>window.probe.root.activeElement===window.probe.find(selector),copy)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(expanded).toBe('false');
  await expect.poll(()=>page.evaluate(selector=>window.probe.root.activeElement===window.probe.find(selector),anchor)).toBe(true);
  const reopen=()=>page.evaluate(()=>{window.probe.focusSibling();window.probe.focus('a.palm-ui-link')});
  await reopen();await expect.poll(expanded).toBe('true');
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(expanded).toBe('false');
  await reopen();await expect.poll(expanded).toBe('true');
  await page.evaluate(()=>window.probe.outside());await expect.poll(expanded).toBe('false');
 });
}
test.describe('touch link preview',()=>{
 test.skip(({browserName})=>browserName==='firefox','Playwright Firefox does not support mobile context emulation');
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('visible preview trigger regains focus in a closed shadow root',async({page})=>{
  await page.evaluate(()=>window.mountProbe('link','closed'));
  const trigger='.palm-ui-link-preview__trigger',copy='.palm-ui-link-preview__copy';
  const expanded=()=>page.evaluate(()=>window.probe.find('.palm-ui-link-preview__trigger')?.getAttribute('aria-expanded'));
  const target=await page.evaluate(selector=>{
   const element=window.probe.find(selector),rect=element.getBoundingClientRect();
   const viewport=window.visualViewport;
   window.touchEvidence=[];
   for(const type of ['pointerdown','pointerup','touchstart','touchend','click']){
    element.addEventListener(type,event=>window.touchEvidence.push({type:event.type,trusted:event.isTrusted}),{passive:true});
   }
   return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,width:rect.width,height:rect.height,
    viewportWidth:viewport?.width??innerWidth,viewportHeight:viewport?.height??innerHeight,scale:viewport?.scale??1};
  },trigger);
  expect(target.width).toBeGreaterThan(0);expect(target.height).toBeGreaterThan(0);
  expect(target.scale).toBeCloseTo(1,3);
  expect(target.x).toBeGreaterThan(0);expect(target.x).toBeLessThan(target.viewportWidth);
  expect(target.y).toBeGreaterThan(0);expect(target.y).toBeLessThan(target.viewportHeight);
  // A DOM click is not a touch interaction: it omits touch/pointer events and hit testing.
  await page.touchscreen.tap(target.x,target.y);
  // Distinguish an input-delivery failure from a component that receives a
  // trusted click but does not open. Keep the actual touch path on all browsers.
  const touchState=()=>page.evaluate(selector=>({expanded:window.probe.find(selector)?.getAttribute('aria-expanded'),clicks:window.touchEvidence.filter(e=>e.type==='click'&&e.trusted).length,events:window.touchEvidence}),trigger);
  await expect.poll(touchState).toMatchObject({expanded:'true',clicks:1});
  await page.evaluate(selector=>window.probe.focus(selector),copy);
  await expect.poll(()=>page.evaluate(selector=>window.probe.root.activeElement===window.probe.find(selector),copy)).toBe(true);
  await page.keyboard.press('Escape');await expect.poll(expanded).toBe('false');
  await expect.poll(()=>page.evaluate(selector=>window.probe.root.activeElement===window.probe.find(selector),trigger)).toBe(true);
 });
});

for (const mode of ['open','closed']) {
 test('Vue disclosure restores local focus and respects a newer outside focus in '+mode+' roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('collapse',mode),mode);
  await page.evaluate(()=>window.probe.focus('#collapse-field'));
  await page.evaluate(()=>window.probe.setValue(false));
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.find('.palm-ui-disclosure__trigger'))).toBe(true);
  await page.evaluate(async()=>{window.probe.setValue(true);await window.probe.settle();window.probe.focus('#collapse-field');window.probe.setValue(false);document.getElementById('outside').focus()});
  await expect(page.locator('#outside')).toBeFocused();
 });
 test('Vue swap preserves focused input and value in '+mode+' nested roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('swap',mode),mode);
  await page.evaluate(()=>{window.probe.focus('#second-field');window.probe.find('#second-field').value='Edited';window.originalField=window.probe.find('#second-field');window.probe.setValue(true)});
  await expect.poll(()=>page.evaluate(()=>window.probe.find('#second-field')===window.originalField)).toBe(true);
  await expect.poll(()=>page.evaluate(()=>window.originalField.value)).toBe('Edited');
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.originalField)).toBe(true);
  await page.evaluate(()=>{window.probe.focusSibling();window.probe.setValue(false)});
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.sibling)).toBe(true);
  await page.evaluate(()=>delete window.originalField);
 });
}

test('Vue search popup tracks scrolling and closes repeatedly in a nested closed root',async({page})=>{
 await page.evaluate(()=>window.mountProbe('search','closed',true));
 const opened=()=>page.evaluate(()=>Boolean(window.probe.find('.palm-ui-search-input__dropdown')?.matches(':popover-open')));
 for(let i=0;i<3;i++){
  await page.evaluate(()=>{window.probe.focus('input');window.probe.click('input')});
  await expect.poll(opened).toBe(true);
  await scrollSearchAndVerifyAlignment(page);
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe(false);
 }
 await page.evaluate(()=>window.destroyProbe());
 expect(await page.evaluate(()=>window.probe)).toBeUndefined();
});

for (const mode of ['open','closed']) {
 test('Vue responsive navigation can mount before insertion in '+mode+' roots',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.evaluate(mode=>window.mountProbe('nav',mode,false,true),mode);
  const opened=()=>expanded(page,'.palm-ui-nav-menu__toggle');
  await expect.poll(opened).toBe('true');
  await inside(page,'.palm-ui-nav-mobile-inline');await expect.poll(opened).toBe('true');
  await page.evaluate(()=>window.probe.pointerSibling());await expect.poll(opened).toBe('false');
  await page.evaluate(()=>window.probe.click('.palm-ui-nav-menu__toggle'));await expect.poll(opened).toBe('true');
  await page.evaluate(()=>window.probe.outside());await expect.poll(opened).toBe('false');
  expect(errors).toEqual([]);
 });
}

for (const mode of ['open','closed']) {
 test('Vue upload restores focus after removing files without overriding outside focus in '+mode+' roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('upload',mode),mode);
  await page.evaluate(()=>window.probe.focus('[data-upload-id] .palm-ui-file-upload__action'));
  await page.evaluate(()=>window.probe.setValue(window.probe.value().slice(1)));
  await expect.poll(()=>page.evaluate(()=>{const p=window.probe;return p.root.activeElement===p.find('[data-upload-id] .palm-ui-file-upload__action')})).toBe(true);
  await page.evaluate(()=>window.probe.setValue([]));
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.find('[data-upload-picker]'))).toBe(true);
  await page.evaluate(async()=>{const p=window.probe;p.setValue([new File(['next'],'next.txt')]);await p.settle();p.focus('[data-upload-id] .palm-ui-file-upload__action');p.setValue([]);p.focusSibling()});
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.sibling)).toBe(true);
 });
 test('Vue table retains keyed focus and recovers removed row and bulk action focus in '+mode+' roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('table',mode),mode);
  await page.evaluate(()=>{const p=window.probe;p.focus('tr[data-table-row-key="number:2"] input');window.originalCheckbox=p.root.activeElement;p.setTableSort({key:'value',direction:'ascending'})});
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.originalCheckbox&&window.probe.find('tbody tr:first-child input')===window.originalCheckbox)).toBe(true);
  await page.evaluate(()=>window.probe.setTableRows([{id:1,value:'B'}]));
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.find('.palm-ui-table'))).toBe(true);
  await page.evaluate(()=>{const p=window.probe;p.focus('.palm-ui-table-bulk-actions__clear');p.click('.palm-ui-table-bulk-actions__clear')});
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.find('.palm-ui-table')&&!window.probe.find('.palm-ui-table-bulk-actions'))).toBe(true);
  await page.evaluate(async()=>{const p=window.probe;p.setValue([1]);await p.settle();p.focusSibling();p.setValue([])});
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.sibling)).toBe(true);
  await page.evaluate(()=>delete window.originalCheckbox);
 });
}

for (const mode of ['open','closed']) {
 test('Vue expanding gallery recovers removed panel focus and keeps keyed identity in '+mode+' roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('gallery',mode),mode);
  const items=[{id:'a',title:'Alpha',image:'/a.png'},{id:'b',title:'Beta',image:'/b.png'}];
  await page.evaluate(items=>{const p=window.probe;p.focus('[data-gallery-key=b]');window.galleryPanel=p.root.activeElement;p.setGalleryItems([...items].reverse())},items);
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.galleryPanel&&window.probe.find('[data-gallery-key=b]')===window.galleryPanel)).toBe(true);
  await page.evaluate(items=>window.probe.setGalleryItems([items[0]]),items);
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.find('[data-gallery-key=a]'))).toBe(true);
  await page.evaluate(items=>{const p=window.probe;p.setGalleryItems(items);p.focusSibling()},items);
  await expect.poll(()=>page.evaluate(()=>window.probe.root.activeElement===window.probe.sibling)).toBe(true);
  await page.evaluate(()=>delete window.galleryPanel);
 });
}

for (const mode of ['open','closed']) {
 test('Vue search closes on direct host interactions but preserves internal events in '+mode+' roots',async({page})=>{
  await page.evaluate(mode=>window.mountProbe('search',mode),mode);
  const opened=()=>page.evaluate(()=>Boolean(window.probe.find('.palm-ui-search-input__dropdown')?.matches(':popover-open')));
  const show=()=>page.evaluate(()=>{window.probe.focus('input');window.probe.click('input')});
  await show();await expect.poll(opened).toBe(true);
  await inside(page,'#result');await expect.poll(opened).toBe(true);
  await page.evaluate(()=>window.probe.pointer(window.probe.root.host));await expect.poll(opened).toBe(false);
  await show();await expect.poll(opened).toBe(true);
  await page.evaluate(()=>window.probe.pointer(window.probe.enclosing.host));await expect.poll(opened).toBe(false);
 });
}
