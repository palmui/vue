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

test('image preview releases broken URLs immediately and valid URLs on removal or unmount',async({page})=>{
 const images=page.getByRole('group',{name:'Pictures'});
 await page.evaluate(()=>{
   const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
   const created=[],revoked=[];
   window.previewAudit={created,revoked};
   URL.createObjectURL=file=>{const url=create(file);created.push({name:file.name,url});return url};
   URL.revokeObjectURL=url=>{revoked.push(url);revoke(url)};
 });
 await images.locator('input[type=file]').setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('not a PNG')});
 await expect(images.locator('.palm-ui-image-upload__fallback')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.previewAudit.revoked.length)).toBe(1);
 const broken=await page.evaluate(()=>window.previewAudit.created[0].url);
 expect(await page.evaluate(()=>window.previewAudit.revoked)).toEqual([broken]);
 await images.getByRole('button',{name:'Удалить файл broken.png'}).click();
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==','base64');
 await images.locator('input[type=file]').setInputFiles({name:'valid.png',mimeType:'image/png',buffer:png});
 const img=images.locator('.palm-ui-image-upload__media img');
 await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 const live=await page.evaluate(()=>window.previewAudit.created[1].url);
 expect(await page.evaluate(()=>window.previewAudit.revoked)).toEqual([broken]);
 await page.evaluate(()=>window.api.destroy());
 expect(await page.evaluate(()=>window.previewAudit.revoked)).toEqual([broken,live]);
});

test('externally supplied non-images and object URL errors render a fallback without crashing',async({page})=>{
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const images=page.getByRole('group',{name:'Pictures'});
 await page.evaluate(()=>{
   window.previewAttempts=[];
   URL.createObjectURL=file=>{window.previewAttempts.push(file.name);throw Error('preview unavailable')};
   window.api.setPictures([new File(['text'],'external.txt',{type:'text/plain'}),new File(['data'],'unavailable.png',{type:'image/png'})]);
 });
 await expect(images.locator('.palm-ui-image-upload__fallback')).toHaveCount(2);
 expect(await page.evaluate(()=>window.previewAttempts)).toEqual(['unavailable.png']);
 expect(errors).toEqual([]);
 await page.evaluate(()=>window.api.destroy());
});
