import {test,expect} from './coverage-fixture.mjs';
test('feedback uses shared progress timing, checklist completion, timeline expansion and consent',async({page})=>{
 await page.goto('/tests/browser/feedback.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const route=page.locator('.palm-ui-route-progress');await expect(route.getByRole('progressbar')).toHaveCount(0);
 await page.evaluate(()=>window.api.setActive(true));await expect(route.getByRole('progressbar')).toHaveAttribute('aria-valuenow','42');
 await page.evaluate(()=>window.api.setActive(false));await expect(route.getByRole('progressbar')).toHaveCount(0);
 await page.getByRole('checkbox',{name:'Task B'}).check();await expect.poll(()=>page.evaluate(()=>window.api.completed())).toEqual(['b']);await expect.poll(()=>page.evaluate(()=>window.api.finished.length)).toBe(1);
 await page.getByRole('button',{name:'Event'}).click();await expect(page.getByText('Details',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Принять все'}).click();await expect.poll(()=>page.evaluate(()=>window.api.consent())).toEqual(['required','analytics']);
 await page.evaluate(()=>window.api.destroy());
});

test('Vue consent does not persist or close a rejected controlled choice',async({page})=>{
 await page.goto('/tests/browser/feedback.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 await page.evaluate(()=>window.api.allowConsent(false));
 await page.getByRole('button',{name:'Настроить',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Использование cookie'});
 await expect(dialog.getByRole('switch',{name:'Necessary'})).toBeDisabled();
 await dialog.getByRole('switch',{name:'Analytics'}).check();
 await dialog.getByRole('button',{name:'Сохранить выбор'}).click();
 await expect(dialog).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('palmui-vue-consent-test'))).toBeNull();
 expect(await page.evaluate(()=>window.api.consentEvents.length)).toBe(0);
 await page.evaluate(()=>window.api.allowConsent(true));
 await dialog.getByRole('button',{name:'Сохранить выбор'}).click();
 await expect(dialog).toBeHidden();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('palmui-vue-consent-test')).value)).toEqual(['required','analytics']);
 expect(await page.evaluate(()=>window.api.consentEvents.length)).toBe(1);
});

test('Vue feedback uses the same safe link protocol policy as the native renderer',async({page})=>{
 await page.goto('/tests/browser/feedback.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const banner=page.locator('.palm-ui-cookie-consent'),checklist=page.locator('.palm-ui-setup-checklist');
 await expect(banner.locator('a')).toHaveCount(0);
 await expect(checklist.getByRole('button',{name:'Setup',exact:true})).toBeVisible();
 await expect(checklist.locator('a[href]')).toHaveCount(0);
 await page.evaluate(()=>window.api.setLinks('/privacy','/setup'));
 await expect(banner.locator('a')).toHaveAttribute('href','/privacy');
 await expect(checklist.getByRole('link',{name:'Setup',exact:true})).toHaveAttribute('href','/setup');
});
