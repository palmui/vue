import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/upload.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('Vue upload uses controlled selection, rejects file type, cancels and retries without stale progress',async({page})=>{
 const field=page.getByRole('group',{name:'Documents'}),input=field.locator('input[type=file]');
 await input.setInputFiles([{name:'ok.txt',mimeType:'text/plain',buffer:Buffer.from('ok')},{name:'bad.exe',mimeType:'application/octet-stream',buffer:Buffer.from('bad')}]);
 await expect.poll(()=>page.evaluate(()=>window.api.files())).toEqual(['ok.txt']);
 await expect(field.getByRole('alert')).toContainText('bad.exe');
 await field.getByRole('button',{name:'Загрузить',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.tasks.length)).toBe(1);
 expect(await page.evaluate(()=>({name:window.api.tasks[0].file.name,aborted:window.api.tasks[0].ctx.signal.aborted}))).toEqual({name:'ok.txt',aborted:false});
 const row=field.locator('[data-upload-id]'),original=await row.elementHandle();
 try{
 await page.evaluate(()=>window.api.tasks[0].ctx.onProgress(42));await expect(field.getByRole('progressbar')).toHaveAttribute('aria-valuenow','42');
 expect(await row.evaluate((node,initial)=>node===initial,original)).toBe(true);
 await field.getByRole('button',{name:'Отменить загрузку ok.txt'}).click();
 expect(await page.evaluate(()=>window.api.tasks[0].ctx.signal.aborted)).toBe(true);
 await field.getByRole('button',{name:'Повторить загрузку ok.txt'}).click();
 await expect.poll(()=>page.evaluate(()=>window.api.tasks.length)).toBe(2);
 expect(await page.evaluate(()=>({name:window.api.tasks[1].file.name,aborted:window.api.tasks[1].ctx.signal.aborted}))).toEqual({name:'ok.txt',aborted:false});
 await page.evaluate(async()=>{window.api.tasks[0].ctx.onProgress(77);window.api.tasks[0].resolve('stale');await new Promise(resolve=>setTimeout(resolve,0));});
 expect(await page.evaluate(()=>window.api.events)).toEqual([['reject','type']]);
 await expect(field.getByRole('progressbar')).toBeVisible();
 await expect(field.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
 expect(await row.evaluate((node,initial)=>node===initial,original)).toBe(true);
 await page.evaluate(()=>window.api.tasks[1].ctx.onProgress(35));
 await expect(field.getByRole('progressbar')).toHaveAttribute('aria-valuenow','35');
 await page.evaluate(()=>window.api.tasks[1].resolve('fresh'));
 await expect.poll(()=>page.evaluate(()=>window.api.events)).toEqual([['reject','type'],['success','ok.txt','fresh']]);
 await field.getByRole('button',{name:'Удалить файл ok.txt'}).click();await expect.poll(()=>page.evaluate(()=>window.api.files())).toEqual([]);
 await expect(row).toHaveCount(0);expect(await original.evaluate(node=>node.isConnected)).toBe(false);
 }finally{await original.dispose();}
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
 const png='iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==';
 await page.evaluate(()=>{
   const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
   const created=[],revoked=[];
   window.previewAudit={created,revoked,restore(){URL.createObjectURL=create;URL.revokeObjectURL=revoke;}};
   URL.createObjectURL=file=>{const url=create(file);created.push({name:file.name,url});return url};
   URL.revokeObjectURL=url=>{revoked.push(url);revoke(url)};
 });
 try{
   await test.step('adopt broken file and release its URL on decode error',async()=>{
     await page.evaluate(()=>window.api.setPictures([new File(['not a PNG'],'broken.png',{type:'image/png'})]));
     await expect(images.locator('.palm-ui-image-upload__fallback')).toBeVisible();
     await expect.poll(()=>page.evaluate(()=>window.previewAudit.created.length)).toBe(1);
     await expect.poll(()=>page.evaluate(()=>window.previewAudit.revoked)).toEqual(await page.evaluate(()=>window.previewAudit.created.map(item=>item.url)));
   });
   await test.step('replace broken file and decode a valid image',async()=>{
     await page.evaluate(png=>window.api.setPictures([new File([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],'valid.png',{type:'image/png'})]),png);
     const img=images.locator('.palm-ui-image-upload__media img');
     await expect(img).toBeVisible();
     await expect.poll(()=>img.evaluateAll(nodes=>nodes.map(el=>[el.complete,el.naturalWidth,el.naturalHeight]))).toEqual([[true,2,2]]);
     expect(await img.evaluate(async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight]})).toEqual([2,2]);
     const audit=await page.evaluate(()=>({created:window.previewAudit.created,revoked:window.previewAudit.revoked}));
     expect(audit.created.map(item=>item.name)).toEqual(['broken.png','valid.png']);
     expect(audit.revoked).toEqual([audit.created[0].url]);
     await expect(img).toHaveAttribute('src',audit.created[1].url);
   });
   await test.step('remove valid file and verify exactly-once revocation',async()=>{
     await page.evaluate(()=>window.api.setPictures([]));
     await expect(images.locator('.palm-ui-image-upload__tile')).toHaveCount(0);
     await expect.poll(()=>page.evaluate(()=>window.previewAudit.revoked)).toEqual(await page.evaluate(()=>window.previewAudit.created.map(item=>item.url)));
   });
   await test.step('unmount another live preview',async()=>{
     await page.evaluate(png=>window.api.setPictures([new File([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],'unmount.png',{type:'image/png'})]),png);
     const img=images.locator('img');
     await expect.poll(()=>img.evaluateAll(nodes=>nodes.map(el=>[el.complete,el.naturalWidth,el.naturalHeight]))).toEqual([[true,2,2]]);
     const before=await page.evaluate(()=>({created:window.previewAudit.created,revoked:window.previewAudit.revoked}));
     expect(before.created.map(item=>item.name)).toEqual(['broken.png','valid.png','unmount.png']);
     expect(before.revoked).toEqual(before.created.slice(0,2).map(item=>item.url));
     await expect(img).toHaveAttribute('src',before.created[2].url);
     await page.evaluate(()=>window.api.destroy());
     await expect(images).toHaveCount(0);
     expect(await page.evaluate(()=>window.previewAudit.revoked)).toEqual(before.created.map(item=>item.url));
   });
 }finally{
   await page.evaluate(()=>window.previewAudit.restore());
 }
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
