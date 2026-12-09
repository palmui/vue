import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/media-images.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue image reveal shares modality and safe-source handling',async({page})=>{
 const button=page.getByRole('button',{name:'Color Image'});await expect(button.locator('img')).toHaveCount(2);
 await button.dispatchEvent('pointerenter',{pointerType:'touch'});await expect(button).not.toHaveAttribute('data-preview');
 await button.focus();await page.keyboard.press('Space');await expect(button).toHaveAttribute('aria-pressed','true');
 await page.evaluate(()=>window.api.source('javascript:alert(1)'));await expect(button).toHaveAttribute('data-fallback','true');await expect(button.locator('img')).toHaveCount(0);await expect(button).toHaveAttribute('aria-pressed','false');
});
test('Vue gallery uses shared keyboard navigation and controlled selection',async({page})=>{
 const a=page.getByRole('button',{name:'Alpha'}),b=page.getByRole('button',{name:'Beta'});
 await a.focus();await page.keyboard.press('ArrowRight');await expect(b).toBeFocused();await expect(b).toHaveAttribute('aria-pressed','true');await expect(b).toHaveAccessibleDescription('Second panel');
 await page.evaluate(()=>window.api.allow(false));await page.keyboard.press('Home');await expect(a).toBeFocused();await expect(b).toHaveAttribute('aria-pressed','true');
});
