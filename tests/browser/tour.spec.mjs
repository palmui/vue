import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/tour.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue tour shares late-target observation, visibility, padding and focus restoration',async({page})=>{
 await page.getByRole('button',{name:'Start'}).click();await page.getByRole('dialog',{name:'Intro'}).getByRole('button',{name:'Next',exact:true}).click();
 const anchored=page.getByRole('dialog',{name:'Anchored'});await expect(anchored.locator('.palm-ui-tour__shade')).toBeVisible();
 await page.evaluate(()=>{const target=document.createElement('button');target.id='late';target.textContent='Late';target.style.cssText='position:absolute;left:40px;top:80px';document.body.append(target)});
 const spotlight=anchored.locator('.palm-ui-tour__spotlight');
 const paddingError=padding=>spotlight.evaluate((element,padding)=>{
  const target=document.getElementById('late').getBoundingClientRect();
  const actual=element.getBoundingClientRect();
  return Math.max(Math.abs(actual.left-target.left+padding),
   Math.abs(actual.top-target.top+padding),
   Math.abs(actual.right-target.right-padding),
   Math.abs(actual.bottom-target.bottom-padding));
 },padding);
 const verifySpotlight=async padding=>{
  await expect(spotlight).toBeVisible();
  await expect.poll(()=>paddingError(padding)).toBeLessThan(0.5);
  await expect(anchored.locator('.palm-ui-tour__shade')).toHaveCount(0);
 };
 await verifySpotlight(8);
 await page.evaluate(()=>window.api.setPadding(20));await verifySpotlight(20);
 // Exercise the Vue adapter's observation of live layout changes without
 // replacing the current step or calling the placement implementation.
 await page.evaluate(()=>{
  const target=document.getElementById('late');
  Object.assign(target.style,{left:'140px',top:'180px',width:'100px',height:'36px'});
 });
 await verifySpotlight(20);
 await page.evaluate(()=>document.getElementById('late').style.visibility='hidden');
 await expect(spotlight).toHaveCount(0);
 await expect(anchored.locator('.palm-ui-tour__shade')).toBeVisible();
 await page.evaluate(()=>document.getElementById('late').style.visibility='visible');
 await verifySpotlight(20);
 await page.evaluate(()=>document.getElementById('late').remove());
 await expect(spotlight).toHaveCount(0);
 await expect(anchored.locator('.palm-ui-tour__shade')).toBeVisible();
 await page.evaluate(()=>{
  const target=document.createElement('button');target.id='late';target.textContent='Replacement';
  target.style.cssText='position:absolute;left:260px;top:100px;width:80px;height:40px';document.body.append(target);
 });
 await verifySpotlight(20);
 await anchored.getByRole('button',{name:'Back'}).click();await expect(page.getByRole('dialog',{name:'Intro'}).getByRole('button',{name:'Next'})).toBeFocused();
 await page.keyboard.press('Escape');await expect(page.locator('.palm-ui-tour')).toBeHidden();await expect(page.getByRole('button',{name:'Start'})).toBeFocused();
});
test('controlled Vue tour completion requires an acknowledged close',async({page})=>{
 const start=page.getByRole('button',{name:'Start'});
 const intro=page.getByRole('dialog',{name:'Intro'}),last=page.getByRole('dialog',{name:'Anchored'});
 const read=()=>page.evaluate(()=>({state:window.api.state(),proposals:[...window.api.proposals],events:[...window.api.events]}));
 await start.click();await page.evaluate(()=>window.api.setAllow(false));
 await expect(intro).toBeVisible();
 expect(await read()).toEqual({state:{open:true,step:0},proposals:[],events:[]});
 await intro.getByRole('button',{name:'Skip'}).click();
 await expect.poll(read).toEqual({state:{open:true,step:0},proposals:[false],events:[]});
 await expect(intro).toBeVisible();
 await intro.getByRole('button',{name:'Next'}).click();
 await expect(last).toBeVisible();
 await last.getByRole('button',{name:'Finish'}).click();
 await expect.poll(read).toEqual({state:{open:true,step:1},proposals:[false,false],events:[]});
 await expect(last).toBeVisible();
 await page.evaluate(()=>window.api.setAllow(true));
 await last.getByRole('button',{name:'Finish'}).click();
 await expect(page.locator('.palm-ui-tour')).toBeHidden();
 await expect.poll(read).toEqual({state:{open:false,step:1},proposals:[false,false,false],events:['finish']});
 await expect(start).toBeFocused();
 await start.click();await expect(intro).toBeVisible();
 await intro.getByRole('button',{name:'Skip'}).click();
 await expect(page.locator('.palm-ui-tour')).toBeHidden();
 await expect.poll(read).toEqual({state:{open:false,step:0},proposals:[false,false,false,false],events:['finish','skip']});
 await expect(start).toBeFocused();
});
