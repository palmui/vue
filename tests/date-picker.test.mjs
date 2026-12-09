import test from 'node:test';import assert from 'node:assert/strict';import {createSSRApp,h} from 'vue';import {renderToString} from 'vue/server-renderer';import {DatePicker,CalendarDatePicker,TimePicker,PeriodPicker} from '@palmui/vue-date-picker';import * as aggregate from '@palmui/vue';
const render=(component,props)=>renderToString(createSSRApp({render:()=>h(component,props)}));
test('date, time and period adapters render server-side and retain direct export identity',async()=>{for(const [name,component] of Object.entries({DatePicker,CalendarDatePicker,TimePicker,PeriodPicker}))assert.equal(aggregate[name],component,name);assert.match(await render(DatePicker,{label:'Date',options:{locale:'en',view:'calendar'}}),/Date/);assert.match(await render(TimePicker,{label:'Time',modelValue:'09:30'}),/09:30/);assert.match(await render(PeriodPicker,{label:'Period',modelValue:'2026-07'}),/2026-07/);});

test('server-rendered picker fields retain canonical successful form controls',async()=>{
 const controls=html=>[...html.matchAll(/<input\b[^>]*type="hidden"[^>]*>/g)].map(match=>match[0]);
 const time=await render(TimePicker,{name:'time',form:'external',modelValue:'09:31',options:{minuteStep:15,formatValue:v=>'At '+v}});
 assert.equal(controls(time).length,1);
 assert.match(controls(time)[0],/name="time"/);
 assert.match(controls(time)[0],/form="external"/);
 assert.match(controls(time)[0],/value="09:30"/);
 assert.match(time,/value="At 09:30"/);
 const date=await render(DatePicker,{name:'date',format:'dmy',modelValue:new Date(2026,6,1),options:{minDate:new Date(2026,6,14)}});
 assert.match(controls(date)[0],/value="2026-07-14"/);
 assert.match(date,/value="14\.07\.2026"/);
 const range=await render(CalendarDatePicker,{name:'range',modelValue:{start:new Date(2026,6,8),end:new Date(2026,6,14)},options:{mode:'range',inline:true}});
 assert.match(controls(range)[0],/value="2026-07-08\/2026-07-14"/);
 const multiple=await render(CalendarDatePicker,{name:'dates',modelValue:[new Date(2026,6,8),new Date(2026,6,14)],options:{mode:'multiple'}});
 assert.equal(controls(multiple).length,2);
 assert.match(controls(multiple)[0],/value="2026-07-08"/);assert.match(controls(multiple)[1],/value="2026-07-14"/);
 const period=await render(PeriodPicker,{name:'period',modelValue:'7/2026',options:{disabled:true}});
 assert.match(controls(period)[0],/value="2026-07"/);assert.match(controls(period)[0],/disabled/);
 assert.equal(controls(await render(TimePicker,{modelValue:'09:30'})).length,0);
});

test('SSR calendar partial ranges never serialize a completed interval, and explicit label relationships survive',async()=>{
 const events=[];
 const inputTags=html=>html.match(/<input\b[^>]*>/g)??[];
 const attr=(tag,name)=>{
  const match=tag.match(new RegExp('(?:^|\\s)'+name+'(?:="([^"]*)"|(?=\\s|/?>))'));
  return match?match[1]??'':undefined;
 };
 const props={name:'range',form:'external',id:'range-field',label:'Range',ariaLabel:'Choose range',describedBy:'help',invalid:true,format:'iso',
  options:{mode:'range',locale:'en'},'onUpdate:modelValue':v=>events.push(v),onChange:(...args)=>events.push(args)};
 for(const [modelValue,serialized] of [
  [{start:null,end:null},''],
  [{start:new Date(2026,6,8),end:null},''],
  [{start:new Date(2026,6,8),end:new Date(2026,6,14)},'2026-07-08/2026-07-14'],
 ]){
  const html=await render(CalendarDatePicker,{...props,modelValue});
  const inputs=inputTags(html),fields=inputs.filter(tag=>attr(tag,'type')==='hidden'),editor=inputs.find(tag=>attr(tag,'id')==='range-field');
  assert.equal(fields.length,1);assert.equal(attr(fields[0],'name'),'range');
  assert.equal(attr(fields[0],'form'),'external');assert.equal(attr(fields[0],'value'),serialized);
  assert.ok(editor);assert.equal(attr(editor,'name'),undefined);assert.equal(attr(editor,'form'),'external');
  assert.equal(attr(editor,'readonly'),'');assert.equal(attr(editor,'aria-label'),'Choose range');
  assert.equal(attr(editor,'aria-invalid'),'true');assert.equal(attr(editor,'aria-describedby'),'help');
  assert.match(html,/<label\b[^>]*for="range-field"/);
  assert.doesNotMatch(html,/popover="manual"|sdp-calendar__day/);
 }
 assert.deepEqual(events,[]);
 const noValues=await render(CalendarDatePicker,{name:'dates',options:{mode:'multiple'},modelValue:[]});
 assert.equal(inputTags(noValues).filter(tag=>attr(tag,'type')==='hidden').length,0);
});
