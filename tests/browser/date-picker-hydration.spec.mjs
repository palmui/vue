import {test,expect} from './coverage-fixture.mjs';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {TimePicker} from '@palmui/vue-date-picker';
import {pickerCase} from './picker-cases.mjs';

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

const examples = [
  {kind: 'date', fields: ['2026-07-14'], display: ['14.07.2026'], draft: '19.07.2026', changed: ['2026-07-19']},
  {kind: 'range', fields: ['2026-07-08/2026-07-14'], display: ['2026-07-08 – 2026-07-14'],
    draft: '2026-07-09 – 2026-07-16', changed: ['2026-07-09/2026-07-16']},
  {kind: 'inline', fields: ['2026-07-08/2026-07-14'], display: []},
  {kind: 'multiple', fields: ['2026-07-08', '2026-07-14'], display: ['2026-07-08, 2026-07-14'],
    draft: '2026-07-10, 2026-07-15', changed: ['2026-07-10', '2026-07-15']},
  {kind: 'period', fields: ['2026-07'], display: ['2026-07'], draft: '2026-09', changed: ['2026-09']},
  {kind: 'disabled', fields: ['2026-07'], display: ['2026-07'], disabled: true},
]
for (const {kind, fields, display, draft, changed, disabled = false} of examples) {
  test('hydrated ' + kind + ' owns exactly its external form controls', async ({page}) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (/\b(hydration|mismatch)\b/i.test(message.text())) errors.push(message.text()) })
    const [component, props] = pickerCase(kind)
    const markup = await renderToString(createSSRApp({render: () => h(component, props)}))
    await page.goto('/tests/browser/date-picker-hydration.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true')
    const result = await page.evaluate(([kind, markup]) => hydratePicker(kind, markup), [kind, markup])
    const values = disabled ? [] : fields
    const initial = {fields: fields.map(v => ['value', v, disabled]), display, values, external: true}
    expect(result).toEqual({before: initial, after: initial, retired: true})
    const read = () => page.evaluate(() => picker.read())
    const silent = {proposals: 0, changes: 0, warnings: [], caller: true}
    expect(await read()).toMatchObject({...silent, submissions: []})
    await page.evaluate(() => picker.submit())
    expect(await read()).toMatchObject({...silent, submissions: [values], values})
    if (draft) {
      const input = page.getByRole('combobox', {name: 'Selection'})
      await input.fill(draft)
      await expect(input).toBeFocused()
      await page.evaluate(() => picker.submit())
      await expect.poll(read).toMatchObject({values: changed, proposals: 1, changes: 1, submissions: [values, changed]})
      await page.evaluate(() => picker.reset())
      await expect.poll(read).toMatchObject({...initial, proposals: 2, changes: 2, submissions: [values, changed]})
    }
    const end = await page.evaluate(() => picker.unmount())
    expect(end).toMatchObject({values: [], fields: [], detached: true, empty: true, caller: true, warnings: []})
    expect(errors).toEqual([])
  })
}
