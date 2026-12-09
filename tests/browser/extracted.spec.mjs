import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/extracted.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('form adapters preserve controlled text and exact decimal values in both directions',async({page})=>{
 const name=page.getByRole('textbox',{name:'Name',exact:true});
 const input=page.getByRole('spinbutton',{name:'Number',exact:true});
 const read=()=>page.evaluate(()=>({text:window.api.text(),number:window.api.number(),textUpdates:window.api.textUpdates,numberUpdates:window.api.numberUpdates}));
 await expect(name).toHaveValue('');
 await expect(input).toHaveValue('0');
 await name.fill('Palm');
 await expect.poll(read).toEqual({text:'Palm',number:0,textUpdates:['Palm'],numberUpdates:[]});
 await page.evaluate(()=>window.api.setText('External'));
 await expect(name).toHaveValue('External');
 await name.fill('');
 await expect.poll(read).toEqual({text:'',number:0,textUpdates:['Palm',''],numberUpdates:[]});
 await input.focus();
 await expect(input).toBeFocused();
 const values=[];
 for(const value of [.1,.2,.3]){
   await page.keyboard.press('ArrowUp');
   values.push(value);
   await expect(input).toHaveValue(String(value));
   await expect(input).toHaveAttribute('aria-valuenow',String(value));
   await expect.poll(read).toEqual({text:'',number:value,textUpdates:['Palm',''],numberUpdates:[...values]});
 }
 await page.evaluate(()=>window.api.setNumber(.5));
 await expect(input).toHaveValue('0.5');
 await expect(input).toHaveAttribute('aria-valuenow','0.5');
 await page.keyboard.press('ArrowDown');
 await expect(input).toHaveValue('0.4');
 await expect.poll(read).toEqual({text:'',number:.4,textUpdates:['Palm',''],numberUpdates:[.1,.2,.3,.4]});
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
 const zone=page.getByRole('combobox',{name:'Time zone',exact:true});
 const readZone=()=>page.evaluate(()=>({model:window.api.zone(),updates:window.api.zoneUpdates}));
 await expect(zone).toContainText('Calcutta');
 await expect(zone).toContainText('UTC+05:30');
 expect(await readZone()).toEqual({model:'Asia/Calcutta',updates:[]});
 await zone.click();
 const search=page.getByPlaceholder('Search time zones');
 await search.fill('Asia/Kolkata');
 const options=page.getByRole('listbox').getByRole('option');
 await expect(options).toHaveCount(1);
 await expect(options).toContainText('Asia/Calcutta');
 await expect(options).toContainText('UTC+05:30');
 await expect(options).toHaveAttribute('aria-selected','true');
 expect(await readZone()).toEqual({model:'Asia/Calcutta',updates:[]});
 await page.keyboard.press('Escape');
 await expect(zone).toBeFocused();
 await zone.click();
 await search.fill('+05:45');
 await expect(options).toHaveCount(1);
 await expect(options).toContainText('Asia/Kathmandu');
 await expect(options).toContainText('UTC+05:45');
 await options.click();
 await expect.poll(readZone).toEqual({model:'Asia/Kathmandu',updates:['Asia/Kathmandu']});
 await expect(zone).toContainText('Kathmandu');
 await expect(zone).toContainText('UTC+05:45');
 await zone.click();
 await search.fill('Asia/Calcutta');
 await expect(options).toHaveCount(1);
 await expect(options).toContainText('Asia/Kolkata');
 await expect(options).toContainText('UTC+05:30');
 await options.click();
 await expect.poll(readZone).toEqual({model:'Asia/Kolkata',updates:['Asia/Kathmandu','Asia/Kolkata']});
 await expect(zone).toContainText('Kolkata');
 await expect(zone).toContainText('UTC+05:30');
});

test('country selection switches to the chosen option’s decoded flag and restores the original flag',async({page})=>{
 const combo=page.getByRole('combobox',{name:'Country',exact:true});
 const flag=page.locator('.palm-ui-selectbox').filter({has:combo}).locator('.palm-ui-selectbox-prefix img');
 async function decodedSource(image){
  await expect(image).toBeVisible();
  await expect.poll(()=>image.evaluate(el=>el.complete&&el.naturalWidth>0&&el.naturalHeight>0&&!!el.currentSrc)).toBe(true);
  return image.evaluate(el=>el.currentSrc);
 }
 expect(await page.evaluate(()=>window.api.country())).toBe('US');
 const initial=await decodedSource(flag);
 await combo.click();
 const british=page.getByRole('option',{name:/United Kingdom/});
 const american=page.getByRole('option',{name:/United States/});
 await expect(american).toHaveAttribute('aria-selected','true');
 expect(await decodedSource(american.locator('img'))).toBe(initial);
 const britishSource=await decodedSource(british.locator('img'));
 expect(britishSource).not.toBe(initial);
 await british.click();
 await expect.poll(()=>page.evaluate(()=>window.api.country())).toBe('GB');
 await expect(combo).toContainText('United Kingdom');
 expect(await decodedSource(flag)).toBe(britishSource);
 await combo.click();await expect(british).toHaveAttribute('aria-selected','true');
 await american.click();
 await expect.poll(()=>page.evaluate(()=>window.api.country())).toBe('US');
 await expect(combo).toContainText('United States');
 expect(await decodedSource(flag)).toBe(initial);
});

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

test('Vue popover retains trusted internal interaction and dismisses a sibling in a closed shadow root',async({page})=>{
 await page.evaluate(()=>{window.destroyShadowPopover=window.mountShadowPopover('closed')});
 const snapshot=()=>page.evaluate(()=>window.shadowPopoverProbe.state());
 const click=async name=>{
   const point=await page.evaluate(name=>window.shadowPopoverProbe.point(name),name);
   expect(point?.width).toBeGreaterThan(0);
   expect(point?.height).toBeGreaterThan(0);
   const viewport=page.viewportSize();
   expect(point.x).toBeGreaterThan(0);expect(point.x).toBeLessThan(viewport.width);
   expect(point.y).toBeGreaterThan(0);expect(point.y).toBeLessThan(viewport.height);
   await page.mouse.click(point.x,point.y);
 };
 const events=[];
 const record=name=>events.push({name,trusted:true});
 try{
   await click('trigger');record('trigger');
   await expect.poll(snapshot).toMatchObject({open:true,inputFocused:true,nativeOpen:true,events:[...events]});
   await click('input');record('input');
   await page.keyboard.type('Actual input');
   await expect.poll(snapshot).toMatchObject({open:true,inputFocused:true,nativeOpen:true,value:'Actual input',events:[...events]});
   await page.keyboard.press('Escape');
   await expect.poll(snapshot).toMatchObject({open:false,triggerFocused:true,nativeOpen:false,events:[...events]});
   await click('trigger');record('trigger');
   await expect.poll(snapshot).toMatchObject({open:true,inputFocused:true,nativeOpen:true,events:[...events]});
   await click('outside');record('outside');
   await expect.poll(snapshot).toMatchObject({open:false,outsideFocused:true,nativeOpen:false,events:[...events]});
 }finally{await page.evaluate(()=>window.destroyShadowPopover())}
 await expect(page.locator('#vue-shadow-host')).toHaveCount(0);
});
