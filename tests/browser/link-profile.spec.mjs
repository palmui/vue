import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/link-profile.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue link uses shared URL isolation and dismisses keyboard preview',async({page})=>{
 const anchor=page.getByRole('link',{name:'Documentation'}),popup=page.getByRole('group',{name:'Preview'});
 await expect(anchor).toHaveAttribute('rel','nofollow noopener');await page.keyboard.press('Tab');await expect(anchor).toBeFocused();
 await expect(popup).toBeVisible();await expect(popup.locator('a')).toHaveAttribute('href',/\/docs\?x=1$/);
 await popup.getByRole('button',{name:'Copy'}).focus();await page.keyboard.press('Escape');
 await expect(popup).toHaveCount(0);await expect(anchor).toBeFocused();
 await page.evaluate(()=>window.api.href.value='mailto:hello@example.test');await anchor.hover();
 await expect(popup).toHaveCount(0);
});
test('Vue profile image failure is recoverable and saved state remains application owned',async({page})=>{
 const profile=page.getByRole('article',{name:'Profile'}),button=profile.getByRole('button',{name:'Save'});
 await expect(profile.locator('.palm-ui-profile-card__placeholder')).toBeVisible();
 await button.click();await expect(button).toHaveAttribute('aria-pressed','true');
 await profile.getByRole('button',{name:'Contact'}).click();
 expect(await page.evaluate(()=>window.api.events)).toEqual([true,'contact']);
 await page.evaluate(()=>window.api.image.value='data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%221%22%20height%3D%221%22%3E%3C%2Fsvg%3E');
 await expect(profile.getByRole('img',{name:'Profile'})).toBeVisible();
 await expect(profile.locator('.palm-ui-profile-card__placeholder')).toHaveCount(0);
});
