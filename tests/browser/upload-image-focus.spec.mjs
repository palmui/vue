import {test,expect} from './coverage-fixture.mjs';
import {themes,colors,file,ready,tabTo,launch,comparePaint,rows} from './upload-presentation-helpers.mjs';

for(const theme of themes)for(const forcedColors of colors)for(const background of ['black','white'])for(const action of ['remove','retry']){
 test(`image action focus paint survives thumbnail color: ${theme}/${forcedColors}/${background}/${action}`,async({page})=>{
  const root=await ready(page,'images',theme,forcedColors);
  await root.locator('input[type=file]').setInputFiles(await file(page,'images','sample',background));
  const row=rows(root,'images','sample'),image=row.locator('img');
  expect(await image.evaluate(async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight]})).toEqual([64,64]);
  if(action==='retry'){
    await launch(page,root);await expect.poll(()=>page.evaluate(()=>api.tasks.length)).toBe(1);
    await page.evaluate(()=>api.tasks[0].reject(new Error('local failure')));
    await expect(row.getByRole('status')).toHaveText('Не удалось загрузить');
  }
  const button=row.getByRole('button',{name:action==='remove'?/Удалить файл/:/Повторить загрузку/});
  await page.locator('#before').focus();await image.hover();
  const rect=await button.boundingBox();
  const clip={x:Math.floor(rect.x)-5,y:Math.floor(rect.y)-5,width:Math.ceil(rect.x+rect.width)-Math.floor(rect.x)+10,height:Math.ceil(rect.y+rect.height)-Math.floor(rect.y)+10};
  const hover=await page.screenshot({clip,animations:'disabled',caret:'hide'});
  await page.mouse.move(0,0);await tabTo(page,button);
  expect(await button.evaluate(el=>el.matches(':focus-visible'))).toBe(true);
  expect(await button.boundingBox()).toEqual(rect);
  const focused=await page.screenshot({clip,animations:'disabled',caret:'hide'});
  const diff=await comparePaint(page,hover,focused,3);
  if(action==='remove'){
    await page.evaluate(()=>api.disable(true));await expect(button).toBeDisabled();await page.evaluate(()=>api.disable(false));
    await tabTo(page,button);await page.keyboard.press('Enter');await expect(row).toHaveCount(0);
    expect(await page.evaluate(()=>api.tasks.length)).toBe(0);
  }else{
    await page.keyboard.press('Enter');await expect.poll(()=>page.evaluate(()=>api.tasks.map(t=>t.file.name))).toEqual(['sample.png','sample.png']);
    await page.evaluate(()=>api.tasks[1].resolve('done'));await expect(row.getByRole('status')).toHaveText('Загружен');
  }
  expect(diff.contrasting,JSON.stringify(diff)).toBeGreaterThanOrEqual(100);
 });
}
