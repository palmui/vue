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

test('SSR identifies the checked and disabled slots, including external form ownership',async()=>{
 const slots=Object.freeze([{id:'one',label:'09:00'},{id:'two',label:'10:00',disabled:true},{id:'three',label:'11:00'}].map(Object.freeze));
 const events=[];
 const read=html=>(html.match(/<input\b[^>]*type="radio"[^>]*>/g)??[]).map(tag=>({
  value:tag.match(/\svalue="([^"]*)"/)?.[1],
  name:tag.match(/\sname="([^"]*)"/)?.[1],
  form:tag.match(/\sform="([^"]*)"/)?.[1],
  checked:/\schecked(?:[\s=>])/.test(tag),disabled:/\sdisabled(?:[\s=>])/.test(tag),required:/\srequired(?:[\s=>])/.test(tag),
 }));
 const options={slots,name:'slot',form:'external',required:true,'onUpdate:modelValue':value=>events.push(value)};
 const expected=[
  {value:'one',name:'slot',form:'external',checked:false,disabled:false,required:true},
  {value:'two',name:'slot',form:'external',checked:false,disabled:true,required:false},
  {value:'three',name:'slot',form:'external',checked:false,disabled:false,required:true},
 ];
 for(const value of [null,'missing','two','three']){
  const html=await render(TimeSlotPicker,{...options,modelValue:value});
  assert.deepEqual(read(html),expected.map(row=>({...row,checked:value==='three'&&row.value===value})));
 }
 const locked=await render(TimeSlotPicker,{...options,modelValue:'one',disabled:true});
 assert.match(locked,/<fieldset\b[^>]*\sdisabled(?:[\s=>])/);
 assert.deepEqual(read(locked),expected.map(row=>({...row,checked:row.value==='one'})));
 const empty=await render(TimeSlotPicker,{...options,slots:[],emptyLabel:'Nothing available'});
 assert.deepEqual(read(empty),[]);assert.match(empty,/role="status">Nothing available</);
 const unavailable=await render(TimeSlotPicker,{...options,slots:[slots[1]],modelValue:'two',emptyLabel:'Nothing available'});
 assert.deepEqual(read(unavailable),[expected[1]]);assert.match(unavailable,/role="status">Nothing available</);
 assert.deepEqual(events,[]);
});
