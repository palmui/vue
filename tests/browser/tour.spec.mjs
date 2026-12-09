import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/tour.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue tour shares late-target observation, visibility, padding and focus restoration',async({page})=>{
 await page.getByRole('button',{name:'Start'}).click();await page.getByRole('dialog',{name:'Intro'}).getByRole('button',{name:'Next',exact:true}).click();
 const anchored=page.getByRole('dialog',{name:'Anchored'});await expect(anchored.locator('.palm-ui-tour__shade')).toBeVisible();
 await page.evaluate(()=>{const target=document.createElement('button');target.id='late';target.textContent='Late';target.style.cssText='position:absolute;left:40px;top:80px';document.body.append(target)});
 const spotlight=anchored.locator('.palm-ui-tour__spotlight');await expect(spotlight).toBeVisible();
 const width=await spotlight.evaluate(el=>parseFloat(el.style.width));
 await page.evaluate(()=>window.api.setPadding(20));await expect.poll(()=>spotlight.evaluate(el=>parseFloat(el.style.width))).toBeCloseTo(width+24,4);
 await page.evaluate(()=>document.getElementById('late').style.visibility='hidden');await expect(spotlight).toHaveCount(0);
 await page.evaluate(()=>document.getElementById('late').style.visibility='visible');await expect(spotlight).toBeVisible();
 await anchored.getByRole('button',{name:'Back'}).click();await expect(page.getByRole('dialog',{name:'Intro'}).getByRole('button',{name:'Next'})).toBeFocused();
 await page.keyboard.press('Escape');await expect(page.locator('.palm-ui-tour')).toBeHidden();await expect(page.getByRole('button',{name:'Start'})).toBeFocused();
});
test('rejected controlled Vue tour dismissal emits neither finish nor skip',async({page})=>{
 await page.getByRole('button',{name:'Start'}).click();await page.evaluate(()=>window.api.setAllow(false));
 await page.getByRole('dialog',{name:'Intro'}).getByRole('button',{name:'Skip'}).click();
 await expect(page.getByRole('dialog',{name:'Intro'})).toBeVisible();expect(await page.evaluate(()=>window.api.events)).toEqual([]);
 await page.getByRole('dialog',{name:'Intro'}).getByRole('button',{name:'Next'}).click();
 const last=page.getByRole('dialog',{name:'Anchored'});await last.getByRole('button',{name:'Finish'}).click();await expect(last).toBeVisible();
 expect(await page.evaluate(()=>window.api.events)).toEqual([]);
 await page.evaluate(()=>window.api.setAllow(true));await last.getByRole('button',{name:'Finish'}).click();await expect(page.locator('.palm-ui-tour')).toBeHidden();
 expect(await page.evaluate(()=>window.api.events)).toEqual(['finish']);
});
