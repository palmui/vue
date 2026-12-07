import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/upload.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue upload uses controlled selection, rejects file type, cancels and retries without stale progress',async({page})=>{
 const field=page.getByRole('group',{name:'Documents'}),input=field.locator('input[type=file]');
 await input.setInputFiles([{name:'ok.txt',mimeType:'text/plain',buffer:Buffer.from('ok')},{name:'bad.exe',mimeType:'application/octet-stream',buffer:Buffer.from('bad')}]);
 await expect.poll(()=>page.evaluate(()=>window.api.files())).toEqual(['ok.txt']);
 await expect(field.getByRole('alert')).toContainText('bad.exe');
 await field.getByRole('button',{name:'Загрузить',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.tasks.length)).toBe(1);
 await page.evaluate(()=>window.api.tasks[0].ctx.onProgress(42));await expect(field.getByRole('progressbar')).toHaveAttribute('aria-valuenow','42');
 await field.getByRole('button',{name:'Отменить загрузку ok.txt'}).click();
 expect(await page.evaluate(()=>window.api.tasks[0].ctx.signal.aborted)).toBe(true);
 await field.getByRole('button',{name:'Повторить загрузку ok.txt'}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.tasks.length)).toBe(2);
 await page.evaluate(()=>{window.api.tasks[0].resolve('stale');window.api.tasks[1].resolve('fresh')});
 await expect.poll(()=>page.evaluate(()=>window.api.events.filter(e=>e[0]==='success'))).toEqual([['success','ok.txt','fresh']]);
 await field.getByRole('button',{name:'Удалить файл ok.txt'}).click();await expect.poll(()=>page.evaluate(()=>window.api.files())).toEqual([]);
});
test('dropzone auto-uploads and images reject non-image content even with a file picker',async({page})=>{
 const drop=page.getByRole('group',{name:'Drop files'});
 await drop.locator('input[type=file]').setInputFiles({name:'drop.txt',mimeType:'text/plain',buffer:Buffer.from('x')});
 await expect.poll(()=>page.evaluate(()=>window.api.tasks.length)).toBe(1);
 const images=page.getByRole('group',{name:'Pictures'});
 await images.locator('input[type=file]').setInputFiles({name:'not.txt',mimeType:'text/plain',buffer:Buffer.from('x')});
 await expect(images.getByRole('alert')).toContainText('not.txt');
 await page.evaluate(()=>window.api.destroy());expect(await page.evaluate(()=>window.api.tasks[0].ctx.signal.aborted)).toBe(true);
});
