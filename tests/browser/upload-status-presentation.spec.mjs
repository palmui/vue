import {test,expect} from './coverage-fixture.mjs';
import {modes,themes,colors,file,ready,tabTo,launch,statusPaint,readable,rows} from './upload-presentation-helpers.mjs';

for(const mode of modes)for(const theme of themes)for(const forcedColors of colors){
 test(`indeterminate and determinate upload retain readable per-file feedback: ${mode}/${theme}/${forcedColors}`,async({page})=>{
  const root=await ready(page,mode,theme,forcedColors);
  await root.locator('input[type=file]').setInputFiles(await file(page,mode,'sample'));
  const row=rows(root,mode,'sample'),status=row.getByRole('status');
  if(mode==='images')expect(await row.locator('img').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]})).toEqual([64,64]);
  await launch(page,root);await expect.poll(()=>page.evaluate(()=>api.tasks.map(t=>t.file.name))).toEqual(['sample.'+(mode==='images'?'png':'txt')]);
  const progress=row.getByRole('progressbar');await expect(progress).toBeVisible();await expect(progress).not.toHaveAttribute('aria-valuenow');
  await page.locator('#before').focus();
  const observations=[await statusPaint(page,status,'Загружается…')];
  for(const percent of [35,70]){
    await page.evaluate(percent=>api.tasks[0].ctx.onProgress(percent),percent);
    await expect(progress).toHaveAttribute('aria-valuenow',String(percent));
    await expect(row.getByText(percent+'%',{exact:true})).toBeVisible();
    observations.push(await statusPaint(page,status,'Загружается…'));
  }
  await page.evaluate(()=>api.tasks[0].reject(new Error('local failure')));
  await expect(status).toHaveText('Не удалось загрузить');await expect(progress).toHaveCount(0);
  const retry=row.getByRole('button',{name:/Повторить загрузку/});await tabTo(page,retry);await page.keyboard.press('Enter');
  await expect.poll(()=>page.evaluate(()=>api.tasks.length)).toBe(2);
  if(mode==='field'){
    const cancel=row.getByRole('button',{name:/Отменить загрузку/});await tabTo(page,cancel);await page.keyboard.press('Enter');
    await expect(status).toHaveText('Загрузка отменена');expect(await page.evaluate(()=>api.tasks[1].ctx.signal.aborted)).toBe(true);
  }else{
    await page.evaluate(()=>api.tasks[1].resolve('done'));await expect(status).toHaveText('Загружен');
    await expect.poll(()=>page.evaluate(()=>api.events.filter(e=>e[0]==='success').length)).toBe(1);
  }
  readable(observations);
 });
 test(`mixed queue distinguishes uploaded and waiting files: ${mode}/${theme}/${forcedColors}`,async({page})=>{
  const root=await ready(page,mode,theme,forcedColors),input=root.locator('input[type=file]');
  await input.setInputFiles(await file(page,mode,'first'));
  const first=rows(root,mode,'first'),status=first.getByRole('status');
  await page.locator('#before').focus();
  const observations=[await statusPaint(page,status,'В очереди')];
  await launch(page,root);await expect.poll(()=>page.evaluate(()=>api.tasks.length)).toBe(1);
  await page.evaluate(()=>api.tasks[0].resolve('first'));await expect(status).toHaveText('Загружен');await page.locator('#before').focus();
  observations.push(await statusPaint(page,status,'Загружен'));
  await input.setInputFiles(await file(page,mode,'second','white'));
  const second=rows(root,mode,'second');
  observations.push(await statusPaint(page,status,'Загружен'),await statusPaint(page,second.getByRole('status'),'В очереди'));
  expect(await page.evaluate(()=>api.tasks.map(t=>t.file.name))).toEqual(['first.'+(mode==='images'?'png':'txt')]);
  await launch(page,root);await expect.poll(()=>page.evaluate(()=>api.tasks.map(t=>t.file.name))).toEqual(['first.'+(mode==='images'?'png':'txt'),'second.'+(mode==='images'?'png':'txt')]);
  await page.evaluate(()=>api.tasks[1].resolve('second'));
  await expect(second.getByRole('status')).toHaveText('Загружен');
  await expect.poll(()=>page.evaluate(()=>api.events.filter(e=>e[0]==='success').length)).toBe(2);
  await expect(root.getByRole('button',{name:'Загрузить',exact:true})).toHaveAttribute('aria-disabled','true');
  readable(observations);
 });
}

for(const mode of modes)test(`selection without transport preserves its non-upload presentation: ${mode}`,async({page})=>{
  const root=await ready(page,mode,'midnight','none',true);
  await root.locator('input[type=file]').setInputFiles(await file(page,mode,'selected'));
  const status=rows(root,mode,'selected').getByRole('status');await expect(status).toHaveText('Выбран');
  expect(await status.evaluate(el=>getComputedStyle(el).clipPath)).not.toBe('none');
  await expect(root.getByRole('button',{name:'Загрузить',exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>api.tasks.length)).toBe(0);
});
