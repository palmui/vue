import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/extracted.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('form adapters retain native input and exact decimal steps',async({page})=>{
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('Palm');
 const input=page.getByRole('spinbutton',{name:'Number',exact:true});
 await input.focus();await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowUp');
 expect(await page.evaluate(()=>window.api.number())).toBe(.3);
 await expect(input).toHaveValue('0.3');
});
test('Vue popover and tooltip consume independent DOM bindings',async({page})=>{
 const trigger=page.getByRole('button',{name:'Open panel',exact:true});
 await trigger.click();
 await expect(page.getByRole('dialog',{name:'Settings'})).toBeVisible();
 await expect(page.getByRole('textbox',{name:'Panel field'})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(page.getByRole('dialog',{name:'Settings'})).toBeHidden();
 await page.getByRole('button',{name:'Tip',exact:true}).focus();
 await expect(page.getByRole('tooltip')).toHaveText('Help');
 await page.keyboard.press('Escape');await expect(page.getByRole('tooltip')).toBeHidden();
});
test('Select uses the extracted data source and selection algorithms',async({page})=>{
 await page.getByRole('combobox',{name:'Choice',exact:true}).click();
 await page.getByRole('option',{name:'Two',exact:true}).click();
 expect(await page.evaluate(()=>window.api.selection())).toBe(2);
 await page.getByRole('combobox',{name:'Remote',exact:true}).click();
 await page.getByRole('option',{name:'Loaded',exact:true}).click();
 expect(await page.evaluate(()=>window.api.remote())).toBe(3);
});

test('typeahead Vue select shares selected-row popup geometry',async({page})=>{
 const combo=page.getByRole('combobox',{name:'Typeahead',exact:true});await combo.click();
 const row=page.getByRole('option',{name:'Selected',exact:true});await expect(row).toBeVisible();
 await expect.poll(async()=>{const a=await combo.boundingBox(),b=await row.boundingBox();return a&&b?Math.abs(a.y+a.height/2-b.y-b.height/2):Infinity;}).toBeLessThan(3);
 await page.keyboard.press('Escape');await expect(combo).toBeFocused();
});

test('country and time-zone adapters retain ISO IDs, alias search and fractional offsets',async({page})=>{
 const country=page.getByRole('combobox',{name:'Country',exact:true});await country.click();
 await page.getByPlaceholder('Search countries').fill('+44');
 await page.getByRole('option',{name:/United Kingdom/}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.country())).toBe('GB');
 const zone=page.getByRole('combobox',{name:'Time zone',exact:true});await zone.click();
 await page.getByPlaceholder('Search time zones').fill('Asia/Kolkata');
 await expect(page.getByRole('option')).toHaveCount(1);
 await page.keyboard.press('Escape');
 await zone.click();await page.getByPlaceholder('Search time zones').fill('+05:45');
 await page.getByRole('option',{name:/Kathmandu/}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.zone())).toBe('Asia/Kathmandu');
});

test('country flag URL resolves in the packaged Vue adapter',async({page})=>{
 const combo=page.getByRole('combobox',{name:'Country',exact:true});
 const flag=page.locator('.palm-ui-selectbox').filter({has:combo}).locator('.palm-ui-selectbox-prefix img');
 await expect(flag).toBeVisible();
 await expect.poll(()=>flag.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 await combo.click();await page.getByRole('option',{name:/United Kingdom/}).click();
 await expect.poll(()=>flag.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
})

test('Vue popover resolves its trigger and returns focus inside a shadow root',async({page})=>{
 await page.evaluate(()=>{window.destroyShadowPopover=window.mountShadowPopover()});
 const host=page.locator('#vue-shadow-host'),trigger=host.getByRole('button',{name:'Shadow panel',exact:true});
 await trigger.click();
 const panel=host.getByRole('dialog',{name:'Shadow panel'}),input=host.getByRole('textbox',{name:'Shadow field'});
 await expect(panel).toBeVisible();
 await expect(input).toBeFocused();
 expect(await panel.evaluate(el=>el.matches(':popover-open'))).toBe(true);
 await page.keyboard.press('Escape');
 await expect(panel).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await page.evaluate(()=>window.destroyShadowPopover());
 await expect(host).toHaveCount(0);
});

test('Vue popover retains internal events and dismisses a sibling in a closed shadow root',async({page})=>{
 await page.evaluate(()=>{window.destroyShadowPopover=window.mountShadowPopover('closed');window.shadowPopoverProbe.open()});
 const snapshot=()=>page.evaluate(()=>window.shadowPopoverProbe.state());
 await expect.poll(snapshot).toMatchObject({open:true,inputFocused:true,nativeOpen:true});
 await page.evaluate(()=>window.shadowPopoverProbe.inside());
 await expect.poll(snapshot).toMatchObject({open:true,inputFocused:true,nativeOpen:true});
 await page.keyboard.press('Escape');
 await expect.poll(snapshot).toMatchObject({open:false,triggerFocused:true,nativeOpen:false});
 await page.evaluate(()=>window.shadowPopoverProbe.open());
 await expect.poll(snapshot).toMatchObject({open:true,nativeOpen:true});
 await page.evaluate(()=>window.shadowPopoverProbe.outside());
 await expect.poll(snapshot).toMatchObject({open:false,nativeOpen:false});
 await page.evaluate(()=>window.destroyShadowPopover());
});
