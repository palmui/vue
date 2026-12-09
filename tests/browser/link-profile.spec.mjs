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
test('Vue profile saved state changes only after the parent accepts the proposal',async({page})=>{
 const profile=page.getByRole('article',{name:'Profile'}),button=profile.getByRole('button',{name:'Save'});
 const read=()=>page.evaluate(()=>({saved:window.api.saved.value,events:[...window.api.events]}));
 await expect(button).toHaveAttribute('aria-pressed','false');
 expect(await read()).toEqual({saved:false,events:[]});
 await button.click();
 await expect.poll(read).toEqual({saved:false,events:[true]});
 await expect(button).toHaveAttribute('aria-pressed','false');
 await page.evaluate(()=>window.api.acceptSaved.value=true);
 await button.click();
 await expect.poll(read).toEqual({saved:true,events:[true,true]});
 await expect(button).toHaveAttribute('aria-pressed','true');
 await button.click();
 await expect.poll(read).toEqual({saved:false,events:[true,true,false]});
 await expect(button).toHaveAttribute('aria-pressed','false');
 await page.evaluate(()=>window.api.saved.value=true);
 await expect(button).toHaveAttribute('aria-pressed','true');
 expect(await read()).toEqual({saved:true,events:[true,true,false]});
 await profile.getByRole('button',{name:'Contact'}).click();
 await expect.poll(read).toEqual({saved:true,events:[true,true,false,'contact']});
});

test('Vue profile image recovers from successive failures with a decoded replacement',async({page})=>{
 const profile=page.getByRole('article',{name:'Profile'});
 const placeholder=profile.locator('.palm-ui-profile-card__placeholder'),image=profile.getByRole('img',{name:'Profile',exact:true});
 const source='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="blue"/></svg>');
 const verifyImage=async()=>{
  await expect(image).toBeVisible();
  await expect.poll(()=>image.evaluate(el=>({complete:el.complete,width:el.naturalWidth,height:el.naturalHeight}))).toEqual({complete:true,width:24,height:16});
  await expect(placeholder).toHaveCount(0);
 };
 await expect(placeholder).toBeVisible();
 await expect(image).toHaveCount(0);
 await page.evaluate(source=>window.api.image.value=source,source);
 await verifyImage();
 // The only substituted boundary is the response from the image server.
 await page.route('**/profile-unavailable.svg',route=>route.fulfill({status:404,contentType:'text/plain',body:'Image unavailable'}));
 const failed=page.waitForResponse(response=>new URL(response.url()).pathname==='/profile-unavailable.svg');
 await page.evaluate(()=>window.api.image.value='/profile-unavailable.svg');
 expect((await failed).status()).toBe(404);
 await expect(placeholder).toBeVisible();
 await expect(image).toHaveCount(0);
 await page.evaluate(source=>window.api.image.value=source,source);
 await verifyImage();
});
