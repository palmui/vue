import {test,expect} from './coverage-fixture.mjs';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {TimePicker} from '@palmui/vue-date-picker';

test('hydration replaces server form controls without duplicate submission values',async({page})=>{
 const markup=await renderToString(createSSRApp({render:()=>h(TimePicker,{name:'time',form:'external',label:'Time',modelValue:'09:31',options:{minuteStep:15},'onUpdate:modelValue':()=>{}})}));
 await page.goto('/tests/browser/date-picker-hydration.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(markup=>window.hydrateTime(markup),markup);
 expect(result).toEqual({before:{values:['09:30'],fields:1},after:{values:['09:30'],fields:1},warnings:[]});
 const input=page.getByRole('combobox',{name:'Time'});await expect(input).toHaveValue('09:30');
 await input.fill('09:45');await input.press('Enter');
 await expect.poll(()=>page.evaluate(()=>new FormData(document.querySelector('#external')).getAll('time'))).toEqual(['09:45']);
 await page.evaluate(()=>window.hydrated.app.unmount());
 expect(await page.evaluate(()=>new FormData(document.querySelector('#external')).getAll('time'))).toEqual([]);
});
