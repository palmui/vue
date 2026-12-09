import { test, expect } from './coverage-fixture.mjs';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/fixture.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('uncontrolled dialog opens, focuses input, closes by Escape and lazily unmounts content', async ({ page }) => {
  await page.evaluate(() => window.mount());
  expect(await page.evaluate(() => window.api.counts())).toEqual({ mounts: 0, unmounts: 0 });
  await page.getByRole('button', { name: 'Open' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect(dialog).toHaveAttribute('data-state', 'open');
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open' })).toBeFocused();
  expect(await page.evaluate(() => window.api.events)).toEqual(['open', 'after-open', 'close:escape', 'after-close:escape']);
  expect(await page.evaluate(() => window.api.counts())).toEqual({ mounts: 1, unmounts: 1 });
});

test('controlled model is authoritative: ignored open and close do not change native state', async ({ page }) => {
  await page.evaluate(() => window.mount({ controlled: true, accept: false }));
  const read=()=>page.evaluate(()=>({model:window.api.model(),proposals:window.api.proposals,events:window.api.events,counts:window.api.counts()}));
  expect(await page.evaluate(() => window.api.open())).toBe(false);
  await expect(page.locator('dialog')).not.toHaveAttribute('open', '');
  expect(await read()).toEqual({model:false,proposals:[true],events:[],counts:{mounts:0,unmounts:0}});
  await page.evaluate(() => window.api.setModel(true));
  await expect(page.locator('dialog')).toHaveAttribute('data-state', 'open');
  const input=page.getByRole('textbox',{name:'Name'}),original=await input.elementHandle();
  try{
    await input.fill('Retained draft');
    expect(await page.evaluate(() => window.api.close())).toBe(false);
    await expect(page.locator('dialog')).toHaveAttribute('open', '');
    await expect(input).toHaveValue('Retained draft');
    expect(await input.evaluate((node,initial)=>node===initial,original)).toBe(true);
    expect(await read()).toEqual({model:true,proposals:[true,false],events:['open','after-open'],counts:{mounts:1,unmounts:0}});
    await page.evaluate(() => window.api.accept(true));
    expect(await page.evaluate(() => window.api.close())).toBe(true);
    await expect(page.locator('dialog')).not.toHaveAttribute('open', '');
    await expect.poll(read).toEqual({model:false,proposals:[true,false,false],events:['open','after-open','close:programmatic','after-close:programmatic'],counts:{mounts:1,unmounts:1}});
    expect(await original.evaluate(node=>node.isConnected)).toBe(false);
  }finally{await original.dispose();}
});

test('authoritative model closure aborts a pending async guard', async ({ page }) => {
  await page.evaluate(() => window.mount({ controlled: true, guard: true }));
  await page.evaluate(() => window.api.setModel(true));
  await expect(page.locator('dialog')).toHaveAttribute('data-state', 'open');
  await page.keyboard.press('Escape');
  const panel=page.locator('.palm-ui-dialog__panel');
  await expect(panel).toHaveAttribute('aria-busy', 'true');
  await page.evaluate(()=>{window.retiredGuard=window.guard;});
  expect(await page.evaluate(()=>window.retiredGuard.signal.aborted)).toBe(false);
  await page.evaluate(() => window.api.setModel(false));
  await expect(page.locator('dialog')).not.toHaveAttribute('open', '');
  expect(await page.evaluate(() => ({aborted:window.retiredGuard.signal.aborted,events:window.api.events}))).toEqual({aborted:true,events:['open','after-open','close:model','after-close:model']});
  await page.evaluate(()=>window.api.setModel(true));
  await expect(page.locator('dialog')).toHaveAttribute('data-state','open');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('aria-busy','true');
  expect(await page.evaluate(()=>window.guard!==window.retiredGuard&&!window.guard.signal.aborted)).toBe(true);
  await page.evaluate(async()=>{window.retiredGuard.resolve(true);await new Promise(resolve=>setTimeout(resolve,0));});
  await expect(page.locator('dialog')).toHaveAttribute('open','');
  await expect(panel).toHaveAttribute('aria-busy','true');
  expect(await page.evaluate(()=>window.api.events)).toEqual(['open','after-open','close:model','after-close:model','open','after-open']);
  await page.evaluate(()=>window.guard.resolve(true));
  await expect(page.locator('dialog')).not.toHaveAttribute('open','');
  expect(await page.evaluate(()=>window.api.events)).toEqual(['open','after-open','close:model','after-close:model','open','after-open','close:escape','after-close:escape']);
});

test('async dialog guard veto and failure preserve the draft and allow a later successful close', async ({page})=>{
  await page.evaluate(()=>window.mount({controlled:true,guard:true}));
  const opener=page.getByRole('button',{name:'Open',exact:true});
  await opener.click();
  const dialog=page.getByRole('dialog',{name:'Settings'}),panel=dialog.locator('.palm-ui-dialog__panel'),input=dialog.getByRole('textbox',{name:'Name'});
  await expect(dialog).toHaveAttribute('data-state','open');
  await expect(input).toBeFocused();
  await input.fill('Retained draft');
  const original=await input.elementHandle();
  const read=()=>page.evaluate(()=>({model:window.api.model(),proposals:window.api.proposals,events:window.api.events,guards:window.api.guards,counts:window.api.counts()}));
  const baseline=['open','after-open'];
  try{
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('aria-busy','true');
    await expect.poll(()=>page.evaluate(()=>window.api.guards)).toEqual(['escape']);
    await page.evaluate(()=>window.guard.resolve(false));
    await expect(panel).not.toHaveAttribute('aria-busy','true');
    await expect(dialog).toHaveAttribute('open','');
    await expect(input).toHaveValue('Retained draft');
    expect(await input.evaluate((node,initial)=>node===initial,original)).toBe(true);
    await expect.poll(read).toEqual({model:true,proposals:[true],events:[...baseline,'prevented:escape'],guards:['escape'],counts:{mounts:1,unmounts:0}});
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('aria-busy','true');
    await expect.poll(()=>page.evaluate(()=>window.api.guards)).toEqual(['escape','escape']);
    await page.evaluate(()=>window.guard.reject(new Error('guard failure')));
    await expect(panel).not.toHaveAttribute('aria-busy','true');
    await expect(dialog).toHaveAttribute('open','');
    await expect(input).toHaveValue('Retained draft');
    expect(await input.evaluate((node,initial)=>node===initial,original)).toBe(true);
    await expect.poll(read).toEqual({model:true,proposals:[true],events:[...baseline,'prevented:escape','error:Error: guard failure'],guards:['escape','escape'],counts:{mounts:1,unmounts:0}});
    await page.keyboard.press('Escape');
    await expect(panel).toHaveAttribute('aria-busy','true');
    await expect.poll(()=>page.evaluate(()=>window.api.guards)).toEqual(['escape','escape','escape']);
    await page.evaluate(()=>window.guard.resolve(true));
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await original.evaluate(node=>node.isConnected)).toBe(false);
    await expect.poll(read).toEqual({model:false,proposals:[true,false],events:[...baseline,'prevented:escape','error:Error: guard failure','close:escape','after-close:escape'],guards:['escape','escape','escape'],counts:{mounts:1,unmounts:1}});
  }finally{await original.dispose();}
});

test('Drawer shares the same controller and keeps content mounted when configured', async ({ page }) => {
  await page.evaluate(() => window.mount({ drawer: true, keepMounted: true }));
  await page.getByRole('button', { name: 'Open' }).click();
  const drawer = page.getByRole('dialog', { name: 'Settings' });
  await expect(drawer).toHaveAttribute('data-side', 'left');
  await expect(drawer).toHaveAttribute('data-state', 'open');
  const input=drawer.getByRole('textbox',{name:'Name'}),original=await input.elementHandle();
  try{
   await input.fill('Saved draft');
   await drawer.getByRole('button', { name: 'Закрыть панель' }).click();
   await expect(drawer).toBeHidden();
   expect(await page.evaluate(() => window.api.counts())).toEqual({ mounts: 1, unmounts: 0 });
   expect(await original.evaluate(node=>node.isConnected)).toBe(true);
   await page.getByRole('button',{name:'Open'}).click();
   await expect(drawer).toHaveAttribute('data-state','open');
   await expect(input).toHaveValue('Saved draft');
   expect(await input.evaluate((node,initial)=>node===initial,original)).toBe(true);
   await page.evaluate(()=>window.api.destroy());
   expect(await page.evaluate(()=>window.api.counts())).toEqual({mounts:1,unmounts:1});
   expect(await original.evaluate(node=>node.isConnected)).toBe(false);
  }finally{await original.dispose();}
});

test('nested dialogs wait for their parent and release scroll locks on ancestor close', async ({ page }) => {
  // Preserve caller-owned inline declarations and their priority, not
  // merely the default empty body style after releasing the native lock.
  const snapshot=()=>page.evaluate(()=>[document.documentElement,document.body].map(el=>['overflow-x','overflow-y'].map(name=>[el.style.getPropertyValue(name),el.style.getPropertyPriority(name)])));
  await page.evaluate(()=>{
    document.documentElement.style.setProperty('overflow-x','auto');
    document.body.style.setProperty('overflow-y','scroll','important');
  });
  const baseline=await snapshot();
  await page.evaluate(() => window.mount({ nested: true }));
  const opener=page.getByRole('button',{name:'Open',exact:true});
  await opener.click();
  const child=page.getByRole('dialog',{name:'Nested',exact:true});
  await expect(child).toBeVisible();
  await expect(page.locator('dialog:modal')).toHaveCount(2);
  await expect(page.getByRole('textbox', { name: 'Nested field' })).toBeFocused();
  await expect.poll(snapshot).toEqual([[['hidden','important'],['hidden','important']],[['hidden','important'],['hidden','important']]]);
  await page.evaluate(() => window.api.close());
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  await expect.poll(snapshot).toEqual(baseline);
  await expect(opener).toBeFocused();
  expect(await page.evaluate(()=>window.api.counts())).toEqual({mounts:1,unmounts:1});
});

test('programmatic service shares typed content result and unmount settles remaining handles', async ({ page }) => {
  await page.evaluate(() => {
    window.mountService();
    window.first = window.serviceApi.service.open({ title: 'Edit', component: window.serviceApi.Content });
  });
  await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  expect(await page.evaluate(() => window.first.closed)).toEqual({ reason: 'programmatic', value: 42 });
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.evaluate(() => {
    window.second = window.serviceApi.service.open({ title: 'Text', content: '<img src=x>' });
  });
  await expect(page.getByRole('dialog', { name: 'Text' })).toContainText('<img src=x>');
  await expect(page.locator('dialog img')).toHaveCount(0);
  await page.evaluate(() => window.serviceApi.destroy());
  expect(await page.evaluate(() => window.second.closed)).toEqual({ reason: 'dispose', value: undefined });
  expect(await page.evaluate(() => document.body.style.getPropertyValue('overflow-y'))).toBe('');
});

test('native close is reconciled when a controlled owner ignores the update', async ({ page }) => {
  await page.evaluate(() => window.mount({ controlled: true, accept: false }));
  await page.evaluate(() => window.api.setModel(true));
  await expect(page.locator('dialog')).toHaveAttribute('data-state', 'open');
  await page.evaluate(() => document.querySelector('dialog').close());
  await expect.poll(() => page.evaluate(() => window.api.events.filter(e => e === 'after-open').length)).toBe(2);
  await expect(page.locator('dialog')).toHaveAttribute('open', '');
  expect(await page.evaluate(() => window.api.events)).toContain('after-close:native');
  await page.evaluate(() => window.api.setModel(false));
  await expect(page.locator('dialog')).not.toHaveAttribute('open', '');
  expect(await page.evaluate(() => document.body.style.getPropertyValue('overflow-y'))).toBe('');
});

for (const reason of ['programmatic', 'button']) {
 test('Vue modal service shares concurrent close intent: '+reason, async ({page}) => {
  await page.evaluate(reason=>{
    window.mountService();
    window.modalGuardCalls=[];
    window.concurrentModal=window.serviceApi.service.open({
      title:'Concurrent close',content:'Pending approval',
      beforeClose:context=>{
        window.modalGuardCalls.push(context.reason);
        return new Promise(resolve=>{window.approveModal=resolve});
      }
    });
    window.requestModalClose=()=>{
      const service=window.serviceApi.service,handle=window.concurrentModal;
      const first=reason==='button'?service.cancel(handle.id):handle.close(42);
      const rest=Array.from({length:100},(_,i)=>i%2===0?service.cancel(handle.id):handle.close(99));
      window.modalRequest=first;
      return rest.every(request=>request===first);
    };
  },reason);
  const dialog=page.getByRole('dialog',{name:'Concurrent close'});
  await expect(dialog).toHaveAttribute('data-state','open');
  expect(await page.evaluate(()=>window.requestModalClose())).toBe(true);
  await expect.poll(()=>page.evaluate(()=>window.modalGuardCalls)).toEqual([reason]);
  await expect(dialog.locator('.palm-ui-dialog__panel')).toHaveAttribute('aria-busy','true');
  await page.evaluate(()=>window.approveModal(true));
  expect(await page.evaluate(()=>window.modalRequest)).toBe(true);
  expect(await page.evaluate(()=>window.concurrentModal.closed)).toEqual({reason,value:reason==='programmatic'?42:undefined});
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(()=>document.body.style.getPropertyValue('overflow-y'))).toBe('');
  await page.evaluate(()=>window.serviceApi.destroy());
 });
}
