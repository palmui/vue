import {test,expect} from '@playwright/test';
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
