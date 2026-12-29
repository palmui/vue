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

for (const input of ['pointer', 'Space', 'Enter']) {
  test('ProfileCard respects canceled actions from ' + input, async ({ page }) => {
    await page.evaluate(() => { api.acceptSaved.value = true })
    const save = page.getByRole('button', { name: 'Save' })
    const contact = page.getByRole('button', { name: 'Contact' })
    const activate = button => input === 'pointer' ? button.click() : button.press(input)
    const state = () => page.evaluate(() => [api.saved.value, api.events])
    for (const button of [contact, save]) {
      await button.evaluate(el => {
        window.canceled = false
        el.closest('article').addEventListener('click', event => {
          event.preventDefault()
          window.canceled = event.isTrusted && event.defaultPrevented
        }, { capture: true, once: true })
      })
      await activate(button)
      expect(await page.evaluate(() => window.canceled)).toBe(true)
      expect.soft(await state()).toEqual([false, []])
      await expect.soft(save).toHaveAttribute('aria-pressed', 'false', { timeout: 500 })
    }
    await activate(save)
    await activate(contact)
    expect(await state()).toEqual([true, [true, 'contact']])
    await expect(save).toHaveAttribute('aria-pressed', 'true')
  })
}

for (const mode of ['document', 'open', 'closed']) {
  test('ProfileCard headings stay local to independent Vue apps in ' + mode, async ({ page, browserName }) => {
    await page.evaluate(mode => { window.profiles = api.mountProfiles(mode) }, mode)
    const session = browserName === 'chromium' ? await page.context().newCDPSession(page) : null
    for (const name of ['First profile', 'Updated profile']) {
      if (name === 'Updated profile') await page.evaluate(() => profiles.rename())
      expect(await page.evaluate(() => profiles.names())).toEqual([[true, name], [true, 'Second profile']])
      if (session) {
        const { nodes } = await session.send('Accessibility.getFullAXTree')
        const names = nodes.filter(node => node.role?.value === 'article').map(node => node.name?.value)
        expect(names).toEqual(expect.arrayContaining([name, 'Second profile']))
      }
    }
    await session?.detach()
    await page.evaluate(() => profiles.destroy())
  })
}

for (const dir of ['ltr', 'rtl']) {
  test('ProfileCard contains enlarged localized content and usable actions ' + dir, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 850 })
    const profile = page.locator('.palm-ui-profile-card')
    const contact = profile.getByRole('button', { name: 'Persönliche Nachricht senden' })
    const save = profile.getByRole('button', { name: 'Save' })
    await profile.evaluate((article, dir) => {
      const host = article.parentElement
      host.classList.add('palm-ui')
      host.dir = dir
      host.style.width = '180px'
      document.getElementById('app').style.padding = '0'
      api.acceptSaved.value = true
      document.documentElement.style.fontSize = '32px'
      const options = {
        name: 'Alex Morgan', description: 'Technische Dokumentation und Veröffentlichungen',
        contactLabel: 'Persönliche Nachricht senden',
        stats: [{ label: 'Bewertungen', value: '4.9', kind: 'rating' }, { label: 'Veröffentlichungen', value: '1234' }],
      }
      api.profileOptions.value = options
    }, dir)
    await expect(contact).toBeVisible()
    const contained = () => profile.evaluate(article => {
      const card = article.getBoundingClientRect()
      const inside = r => r.left >= card.left - 1 && r.right <= card.right + 1
      const range = document.createRange()
      return card.width <= 181 && [...article.querySelectorAll('h2, p, dt, dd, button')].every(el => {
        range.selectNodeContents(el)
        return inside(el.getBoundingClientRect()) && [...range.getClientRects()].every(inside)
      })
    })
    expect(await contained()).toBe(true)
    await contact.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(save).toBeFocused()
    await page.keyboard.press('Space')
    await expect(save).toHaveAttribute('aria-pressed', 'true')
    await page.evaluate(() => { api.profileOptions.value = { contactLabel: 'Contact' } })
    await expect(profile.getByRole('button', { name: 'Contact' })).toBeVisible()
    expect(await contained()).toBe(true)
    await expect(save).toBeFocused()
    await expect(save).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => api.events)).toEqual(['contact', true])
  })
}
