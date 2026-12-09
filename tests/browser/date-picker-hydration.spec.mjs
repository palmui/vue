import {test,expect} from './coverage-fixture.mjs';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {TimePicker} from '@palmui/vue-date-picker';

test('hydration replaces server form controls without duplicate submission values',async({page})=>{
 const markup=await renderToString(createSSRApp({render:()=>h(TimePicker,{name:'time',form:'external',label:'Time',modelValue:'09:31',options:{minuteStep:15},'onUpdate:modelValue':()=>{}})}));
 await page.goto('/tests/browser/date-picker-hydration.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(markup=>window.hydrateTime(markup),markup);
 expect(result).toEqual({before:{values:['09:30'],fields:1},after:{values:['09:30'],fields:1},fallback:{count:2,readonly:true,display:'09:30',owners:true},retired:true,owned:true,warnings:[],changes:[]});
 const input=page.getByRole('combobox',{name:'Time'});await expect(input).toHaveValue('09:30');
 await input.fill('09:45');
 // Submitting the external native form, rather than committing by Enter,
 // must synchronously serialize the accepted draft for its actual listener.
 await page.evaluate(()=>window.hydrated.form.requestSubmit());
 await expect.poll(()=>page.evaluate(()=>({model:hydrated.model.value,changes:hydrated.changes,submissions:hydrated.submissions,values:new FormData(hydrated.form).getAll('time')}))).toEqual({model:'09:45',changes:['09:45'],submissions:[['09:45']],values:['09:45']});
 expect(await page.evaluate(()=>hydrated.mounted.every(node=>node.isConnected&&node.form===hydrated.form))).toBe(true);
 await page.evaluate(()=>window.hydrated.form.reset());
 await expect(input).toHaveValue('09:30');
 expect(await page.evaluate(()=>({values:new FormData(hydrated.form).getAll('time'),changes:hydrated.changes}))).toEqual({values:['09:30'],changes:['09:45','09:30']});
 await page.evaluate(()=>window.hydrated.app.unmount());
 expect(await page.evaluate(()=>({time:new FormData(hydrated.form).getAll('time'),sentinel:new FormData(hydrated.form).get('sentinel'),detached:hydrated.mounted.every(node=>!node.isConnected),empty:hydrated.host.childElementCount===0}))).toEqual({time:[],sentinel:'caller',detached:true,empty:true});
});
