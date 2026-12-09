import test from 'node:test';import assert from 'node:assert/strict';import {createSSRApp,h} from 'vue';import {renderToString} from 'vue/server-renderer';import {TimeSlotPicker,AppointmentBooking} from '@palmui/vue-booking';import * as aggregate from '@palmui/vue';
const render=(component,props)=>renderToString(createSSRApp({render:()=>h(component,props)}));
test('booking shares native radio semantics and available dates and exports the same Vue components',async()=>{assert.equal(aggregate.TimeSlotPicker,TimeSlotPicker);assert.equal(aggregate.AppointmentBooking,AppointmentBooking);const slots=[{id:'one',label:'09:00'},{id:'two',label:'10:00',disabled:true}];const html=await render(TimeSlotPicker,{slots,modelValue:'one'});assert.match(html,/type="radio"/);assert.match(html,/checked/);assert.match(await render(AppointmentBooking,{days:[{date:'2026-07-14',slots}],modelValue:{date:'2026-07-14',slotId:'one'},locale:'en'}),/09:00/);});

for(const [date, count] of [['0000-01-01',2],['9999-12-31',5]]) {
  test(`booking renders the supported days of the week containing ${date}`, async()=>{
    const slots=[{id:'one',label:'09:00'}];
    const html=await render(AppointmentBooking,{days:[{date,slots}],modelValue:{date,slotId:'one'},locale:'en',weekStartsOn:1});
    assert.equal((html.match(/aria-pressed="(?:true|false)"/g)??[]).length,count);
    assert.equal((html.match(/aria-pressed="true"/g)??[]).length,1);
    assert.match(html,/09:00/);
  });
}
