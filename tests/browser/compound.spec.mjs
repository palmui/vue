import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/compound.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('compound forms use shared email suggestions and OTP normalization',async({page})=>{
 const email=page.locator('.palm-ui-email-input__text');await email.fill('Case@ex');
 await page.getByRole('option',{name:'Case@example.com',exact:true}).click();
 await expect(email).toHaveValue('Case@example.com');
 const code=page.locator('.palm-ui-otp-input input[data-index]').first();
 await code.fill('１２٣۴');
 await expect.poll(()=>page.evaluate(()=>window.api.values().otp)).toBe('1234');
 expect(await page.evaluate(()=>window.api.completed)).toEqual(['1234']);
});
test('default password estimator runs in a packaged worker and publishes only a ready score',async({page})=>{
 const workerUrls=[];
 page.on('worker',worker=>workerUrls.push(worker.url()));
 await page.locator('.palm-ui-password-input input[type=password]').fill('a-long-example-password-2026');
 await expect.poll(()=>page.evaluate(()=>window.api.scores.at(-1)?.status),{timeout:10000}).toBe('ready');
 expect(await page.evaluate(()=>window.api.scores.at(-1).score)).toBeGreaterThanOrEqual(0);
 expect(workerUrls.some(url=>url.startsWith('blob:')||url.startsWith('data:'))).toBe(true);
 await page.evaluate(()=>window.api.destroy());
});
