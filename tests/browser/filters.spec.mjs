import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/filters.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
const read=page=>page.evaluate(()=>({model:window.api.model(),events:window.api.events,proposals:window.api.proposals}));
test('Vue filter calendar retains a partial range until the second date and commits ISO keys',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-07-14T12:00:00Z'));
 const add=page.getByRole('button',{name:'Add',exact:true});
 await add.click();
 await page.getByRole('button',{name:'Date',exact:true}).click();
 const popup=page.locator('.palm-ui-data-filters__popup');
 await expect(popup).toBeVisible();
 const start=popup.getByRole('button',{name:'Wednesday, July 8, 2026',exact:true}),end=popup.getByRole('button',{name:'Sunday, July 12, 2026',exact:true});
 await expect(start).toBeEnabled();await expect(end).toBeEnabled();
 const done=popup.getByRole('button',{name:'Done',exact:true});
 await start.click();await expect(done).toBeDisabled();
 expect(await read(page)).toEqual({model:{combinator:'and',rules:[]},events:[],proposals:[]});
 await end.click();await expect(done).toBeEnabled();
 expect(await read(page)).toEqual({model:{combinator:'and',rules:[]},events:[],proposals:[]});
 await done.click();
 await expect.poll(()=>page.evaluate(()=>window.api.model().rules.length)).toBe(1);
 const committed=await page.evaluate(()=>window.api.model());
 const id=committed.rules[0].id;
 expect(typeof id).toBe('string');expect(id.length).toBeGreaterThan(0);
 const expected={combinator:'and',rules:[{kind:'rule',id,field:'date',operator:'between',value:['2026-07-08','2026-07-12']}]};
 await expect.poll(()=>read(page)).toEqual({model:expected,events:[expected],proposals:[expected]});
 await expect(page.locator('.palm-ui-filter-calendar-host')).toHaveCount(0);
 await expect(popup).toHaveCount(0);
});
for(const locale of ['th-TH','th-TH-u-ca-gregory']){
  test(`Vue date chips keep the editor's Gregorian year after switching to ${locale}`,async({page})=>{
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
    await page.evaluate(()=>window.api.setMode('apply'));
    await page.getByRole('button',{name:'Add',exact:true}).click();
    await page.getByRole('button',{name:'Date',exact:true}).click();
    const popup=page.locator('.palm-ui-data-filters__popup');
    const apply=popup.getByRole('button',{name:'Apply',exact:true});
    await popup.getByRole('button',{name:'Saturday, December 12, 2026'}).click();
    await expect(apply).toBeDisabled();
    await popup.getByRole('button',{name:'Friday, December 18, 2026'}).click();
    await page.evaluate(locale=>window.api.setLocale(locale),locale);
    const checkRange=async()=>{
      await expect(popup.getByRole('grid',{name:/ธันวาคม.*2026/})).toBeVisible();
      for(const day of [12,18]){
        const cell=popup.getByRole('gridcell',{selected:true}).filter({hasText:new RegExp('^'+day+'$')});
        await expect(cell.getByRole('button')).toHaveAccessibleName(new RegExp(day+'.*ธันวาคม.*2026'));
      }
    };
    await checkRange();
    expect(await read(page)).toEqual({model:{combinator:'and',rules:[]},events:[],proposals:[]});
    await apply.click();
    const {model}=await read(page);
    expect(model.rules).toEqual([{kind:'rule',id:expect.any(String),field:'date',operator:'between',value:['2026-12-12','2026-12-18']}]);
    const chip=page.getByRole('button',{name:/^Edit Date/});
    const range=/12.*ธ.*2026.*18.*ธ.*2026/;
    await expect(chip).toHaveText(range);
    await expect(chip).toHaveAccessibleName(range);
    await chip.click();
    await checkRange();
    expect(await read(page)).toEqual({model,events:[model],proposals:[model]});
  });
}

test('apply mode keeps reset changes in draft until explicit confirmation',async({page})=>{
 const model={combinator:'and',rules:[{kind:'rule',id:'published',field:'status',operator:'eq',value:'published'}]};
 await page.evaluate(model=>{window.api.setMode('apply');window.api.setModel(model)},model);
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 const state=()=>read(page);
 const clear=page.getByRole('button',{name:'Clear',exact:true}),popup=page.locator('.palm-ui-data-filters__popup');
 await clear.click();await expect(popup).toBeVisible();
 expect(await state()).toEqual({model,events:[],proposals:[]});
 // Establish focus inside the actual top-layer surface before sending Escape.
 // Visibility can precede the positioner's deferred initial focus handoff.
 const cancel=popup.getByRole('button',{name:'Cancel',exact:true});
 await cancel.focus();await expect(cancel).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(popup).toHaveCount(0);
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 expect(await state()).toEqual({model,events:[],proposals:[]});
 await clear.click();await expect(popup).toBeVisible();
 await popup.getByRole('button',{name:'Apply',exact:true}).click();
 const empty={combinator:'and',rules:[]};
 await expect.poll(state).toEqual({model:empty,events:[empty],proposals:[empty]});
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(0);
 await expect(popup).toHaveCount(0);
});

test('controlled rejection reconciles the transaction before another edit',async({page})=>{
 const model={combinator:'and',rules:[{kind:'rule',id:'published',field:'status',operator:'eq',value:'published'}]};
 await page.evaluate(model=>{window.api.setModel(model);window.api.setAccept(false)},model);
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 await page.getByRole('button',{name:'Clear',exact:true}).click();
 const empty={combinator:'and',rules:[]};
 await expect.poll(()=>read(page)).toEqual({model,events:[empty],proposals:[empty]});
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(1);
 await page.getByRole('button',{name:'Add',exact:true}).click();
 await page.getByRole('button',{name:'Title',exact:true}).click();
 await page.getByRole('textbox',{name:'Value'}).fill('example');
 expect(await read(page)).toEqual({model,events:[empty],proposals:[empty]});
 await page.evaluate(()=>window.api.setAccept(true));
 await page.getByRole('button',{name:'Done',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.model().rules.length)).toBe(2);
 const committed=await page.evaluate(()=>window.api.model());
 const id=committed.rules[1].id;
 expect(typeof id).toBe('string');expect(id.length).toBeGreaterThan(0);expect(id).not.toBe('published');
 const expected={combinator:'and',rules:[model.rules[0],{kind:'rule',id,field:'title',operator:'contains',value:'example'}]};
 await expect.poll(()=>read(page)).toEqual({model:expected,events:[empty,expected],proposals:[empty,expected]});
 await expect(page.getByRole('button',{name:/^Edit Status.*Published/})).toBeVisible();
 await expect(page.getByRole('button',{name:/^Edit Title.*example/})).toBeVisible();
 await expect(page.locator('.palm-ui-data-filters__chip-edit')).toHaveCount(2);
 await expect(page.locator('.palm-ui-data-filters__popup')).toHaveCount(0);
});

for (const [label, field] of [['Budget', 'budget'], ['Views', 'views']]) {
 for (const [endpoint, activation, repaired] of [['Lower', 'Enter', '-5'], ['Upper', 'mouse', '25']]) {
  test(`${label} suppresses ${activation} apply while the ${endpoint} endpoint is incomplete`, async ({page}) => {
   await page.evaluate(() => api.setMode('apply'));
   await page.getByRole('button', {name:'Add', exact:true}).click();
   await page.getByRole('button', {name:label, exact:true}).click();
   const popup = page.locator('.palm-ui-data-filters__popup');
   const apply = popup.getByRole('button', {name:'Apply', exact:true});
   const role = field === 'views' ? 'spinbutton' : 'textbox';
   const lower = popup.getByRole(role, {name:'Lower', exact:true});
   const upper = popup.getByRole(role, {name:'Upper', exact:true});
   const input = endpoint === 'Lower' ? lower : upper;
   await lower.fill('10');
   await upper.fill('20');
   await expect(apply).toBeEnabled();
   await input.focus();
   await page.keyboard.press('ControlOrMeta+a');
   await page.keyboard.press('-');
   await expect(input).toHaveValue('-');
   const disabledWithDraft = await apply.isDisabled();
   if (activation === 'Enter') await page.keyboard.press('Enter');
   else {
    const rect = await apply.boundingBox();
    await page.mouse.click(rect.x + rect.width/2, rect.y + rect.height/2);
   }
   expect(await read(page)).toEqual({model:{combinator:'and', rules:[]}, events:[], proposals:[]});
   expect(disabledWithDraft).toBe(true);
   await expect(popup).toBeVisible();
   await expect(apply).toBeDisabled();
   await expect(input).toHaveAttribute('aria-invalid', 'true');
   if (activation === 'Enter') await expect(input).toHaveValue('-');

   await input.fill(repaired);
   await expect(apply).toBeEnabled();
   if (activation === 'Enter') await page.keyboard.press('Enter');
   else await apply.click();
   await expect(popup).toHaveCount(0);
   const {model, events, proposals} = await read(page);
   const value = endpoint === 'Lower' ? [-5, 20] : [10, 25];
   expect(model.rules).toEqual([{id:expect.any(String), kind:'rule', field, operator:'between', value}]);
   expect(proposals).toEqual([model]);
   expect(events).toEqual([model]);
   await expect(page.getByRole('button', {name:new RegExp(`^Edit ${label}`)})).toBeVisible();
  });
 }
}

for (const from of ['popover', 'sheet']) {
 for (const complete of [false, true]) {
  test(`Vue date filter keeps a ${complete ? 'complete' : 'partial'} range when switching from ${from}`, async ({page}) => {
   const mobile = {width:480, height:950};
   const desktop = {width:1200, height:950};
   await page.setViewportSize(from === 'popover' ? desktop : mobile);
   await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
   await page.evaluate(() => { api.setMode('apply'); api.setResponsive(true); });
   const popover = page.locator('.palm-ui-data-filters__popup');
   const sheet = page.locator('.palm-ui-data-filters__sheet');
   const previous = from === 'popover' ? popover : sheet;
   const next = from === 'popover' ? sheet : popover;
   const day = (surface, label) => surface.getByRole('button', {name:label, exact:true});
   const selected = (surface, date) => surface.getByRole('gridcell', {selected:true}).filter({hasText:new RegExp(`^${date}$`)});
   const apply = surface => surface.getByRole('button', {name:'Apply', exact:true});
   const unchanged = {model:{combinator:'and', rules:[]}, events:[], proposals:[]};
   await page.getByRole('button', {name:'Add', exact:true}).click();
   await previous.getByRole('button', {name:'Date', exact:true}).click();
   await day(previous, 'Saturday, December 12, 2026').click();
   await expect(selected(previous, 12)).toBeVisible();
   await expect(apply(previous)).toBeDisabled();
   if (complete) {
    await day(previous, 'Friday, December 18, 2026').click();
    await expect(apply(previous)).toBeEnabled();
   }
   expect(await read(page)).toEqual(unchanged);

   await page.setViewportSize(from === 'popover' ? mobile : desktop);
   await expect(previous).toHaveCount(0);
   await expect(next).toBeVisible();
   await expect(selected(next, 12)).toBeVisible();
   expect(await read(page)).toEqual(unchanged);
   if (!complete) {
    await expect(apply(next)).toBeDisabled();
    await day(next, 'Friday, December 18, 2026').click();
   }
   await expect(selected(next, 18)).toBeVisible();
   await expect(apply(next)).toBeEnabled();
   expect(await read(page)).toEqual(unchanged);
   await apply(next).click();
   await expect(next).not.toBeVisible();
   const {model, events, proposals} = await read(page);
   expect(model.rules).toEqual([{id:expect.any(String), kind:'rule', field:'date', operator:'between', value:['2026-12-12', '2026-12-18']}]);
   expect(events).toEqual([model]);
   expect(proposals).toEqual([model]);
  });
 }
}

test('Cancel discards a partial Vue date range after a responsive surface change', async ({page}) => {
 await page.setViewportSize({width:480, height:950});
 await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
 await page.evaluate(() => { api.setMode('apply'); api.setResponsive(true); });
 const add = page.getByRole('button', {name:'Add', exact:true});
 const sheet = page.locator('.palm-ui-data-filters__sheet');
 const popup = page.locator('.palm-ui-data-filters__popup');
 const unchanged = {model:{combinator:'and', rules:[]}, events:[], proposals:[]};
 await add.click();
 await sheet.getByRole('button', {name:'Date', exact:true}).click();
 await sheet.getByRole('button', {name:'Saturday, December 12, 2026', exact:true}).click();
 await page.setViewportSize({width:1200, height:950});
 await expect(popup.getByRole('gridcell', {selected:true}).filter({hasText:/^12$/})).toBeVisible();
 await popup.getByRole('button', {name:'Cancel', exact:true}).click();
 await expect(popup).toHaveCount(0);
 expect(await read(page)).toEqual(unchanged);

 await add.click();
 await popup.getByRole('button', {name:'Date', exact:true}).click();
 await expect(popup.getByRole('gridcell', {selected:true})).toHaveCount(0);
 await popup.getByRole('button', {name:'Friday, December 18, 2026', exact:true}).click();
 await expect(popup.getByRole('button', {name:'Apply', exact:true})).toBeDisabled();
 expect(await read(page)).toEqual(unchanged);
});
