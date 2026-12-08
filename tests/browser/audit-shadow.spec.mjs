import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/audit-shadow.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test.afterEach(async({page})=>{await page.evaluate(()=>window.destroyProbe?.());});

for(const mode of ['open','closed']){
 const mount=(page,kind)=>page.evaluate(([kind,mode])=>window.mountProbe(kind,mode),[kind,mode]);
 const expanded=(page,selector)=>page.evaluate(selector=>window.probe.find(selector)?.getAttribute('aria-expanded'),selector);
 const inside=async(page,selector)=>page.evaluate(async selector=>{const p=window.probe;p.pointer(p.find(selector));await p.settle()},selector);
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
  await page.evaluate(()=>window.probe.click('[role=option]'));await expect.poll(()=>page.evaluate(()=>window.probe.value())).toBe('Case@example.com');await expect.poll(opened).toBe('false');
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
