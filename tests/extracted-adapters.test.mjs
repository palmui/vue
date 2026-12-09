import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Field, Input, NumberInput, CurrencyInput } from '@palmui/vue-forms';
import { Popover, DropdownMenu, Tooltip } from '@palmui/vue-popover';
import { Select } from '@palmui/vue-select';
import * as aggregate from '@palmui/vue';
const render = (component, props={}, slots={}) => renderToString(createSSRApp({render:()=>h(component,props,slots)}));
test('new adapters are the same public exports as the aggregate',()=>{
 for(const [name,component] of Object.entries({Field,Input,NumberInput,CurrencyInput,Popover,DropdownMenu,Tooltip,Select})) assert.equal(aggregate[name],component,name);
});
test('field/input and numeric controls render without a browser',async()=>{
 const html=await render(Field,{label:'Amount'},{default:scope=>h(NumberInput,{id:scope.id,modelValue:2.5,name:'amount'})});
 assert.match(html,/Amount/);assert.match(html,/2\.5/);assert.match(html,/spinbutton/);
 assert.match(await render(Input,{modelValue:'Hello'}),/Hello/);
 assert.match(await render(CurrencyInput,{modelValue:12,currency:'USD',locale:'en-US'}),/12/);
});
test('popup and select rendering stays SSR-safe',async()=>{
 assert.match(await render(Popover,{label:'Open'}),/Open/);
 assert.match(await render(DropdownMenu,{groups:[{id:'one',items:[{id:'item',label:'Item'}]}],label:'Actions'}),/Actions/);
 assert.match(await render(Select,{modelValue:1,options:[{label:'One',value:1}]}),/One/);
});

test('compound fields are exported and render without worker or browser globals',async()=>{
 const {EmailInput,PhoneInput,OtpInput,PasswordInput}=await import('@palmui/vue-forms');
 for(const [name,component] of Object.entries({EmailInput,PhoneInput,OtpInput,PasswordInput}))assert.equal(aggregate[name],component,name);
 assert.match(await render(EmailInput,{modelValue:'mail@example.com',label:'Email'}),/mail@example\.com/);
 assert.match(await render(PhoneInput,{modelValue:'+14155552671',country:'US',label:'Phone'}),/415/);
 const otp=await render(OtpInput,{modelValue:'12',length:4,label:'Code'});
 assert.equal((otp.match(/data-index=/g)??[]).length,4);
 assert.match(await render(PasswordInput,{modelValue:'secret',label:'Password'}),/type="password"/);
});

test('TagInput has a stable aggregate export and SSR-safe native form controls',async()=>{
 const {TagInput}=await import('@palmui/vue-forms');
 assert.equal(aggregate.TagInput,TagInput);
 const html=await render(TagInput,{label:'Tags',name:'tags',modelValue:['Café','Vue'],suggestions:['Café','Vue','TypeScript']});
 assert.match(html,/role="combobox"/);
 assert.equal((html.match(/type="hidden"/g)??[]).length,2);
 assert.match(html,/name="tags"/);
 assert.match(html,/value="Café"/);
});

test('location selectors use public aggregate adapters and render on the server',async()=>{
 const {CountrySelect,TimeZoneSelect,phoneFlag}=await import('@palmui/vue-select');
 const forms=await import('@palmui/vue-forms');
 assert.equal(aggregate.CountrySelect,CountrySelect);assert.equal(aggregate.TimeZoneSelect,TimeZoneSelect);
 assert.equal(forms.phoneFlag,phoneFlag);
 const country=await render(CountrySelect,{modelValue:'GB',label:'Country',locale:'en',countries:['US']});
 assert.match(country,/United Kingdom/);assert.match(country,/\+44/);
 const zone=await render(TimeZoneSelect,{modelValue:'Asia/Kathmandu',label:'Time zone',locale:'en',date:new Date('2026-07-15T12:00:00Z')});
 assert.match(zone,/Kathmandu/);assert.match(zone,/UTC\+05:45/);
});


test('country flags are external, package-relative SVG assets in the built library',async()=>{
 const {phoneFlag}=await import('@palmui/vue-select');
 const assets=[];
 for(let a=65;a<=90;a++)for(let b=65;b<=90;b++){
   const code=String.fromCharCode(a,b),src=phoneFlag(code);
   if(src===undefined)continue;
   const url=new URL(src);
   assert.equal(url.protocol,'file:',code);
   assert.ok(url.pathname.endsWith('/flags/'+code.toLowerCase()+'.svg'),code);
   assert.match(readFileSync(url,'utf8'),/<svg\b/,code);
   assets.push(src);
 }
 assert.ok(assets.length>=200);
 assert.equal(new Set(assets).size,assets.length);
});

test('SSR compound fields associate labels and serialize only the intended model values',async()=>{
 const {EmailInput,OtpInput,TagInput}=await import('@palmui/vue-forms');
 const events=[];
 const inputTags=html=>html.match(/<input\b[^>]*>/g)??[];
 const attr=(tag,name)=>{
  const match=tag.match(new RegExp('(?:^|\\s)'+name+'(?:="([^"]*)"|(?=\\s|/?>))'));
  return match?match[1]??'':undefined;
 };
 const formInputs=html=>inputTags(html).filter(tag=>attr(tag,'name')!==undefined).map(tag=>({name:attr(tag,'name'),value:attr(tag,'value'),form:attr(tag,'form'),disabled:attr(tag,'disabled')!==undefined,type:attr(tag,'type')}));
 const email=await render(EmailInput,{id:'email-id',label:'Email',name:'email',form:'external',variant:'combined',domains:['example.com'],modelValue:'Case@example.com',required:true,'onUpdate:modelValue':v=>events.push(v)});
 const editor=inputTags(email).find(tag=>attr(tag,'id')==='email-id');
 assert.ok(editor);assert.equal(attr(editor,'value'),'Case');assert.equal(attr(editor,'form'),'external');assert.equal(attr(editor,'name'),undefined);
 assert.equal(attr(editor,'required'),'');
 assert.match(email,/<label\b[^>]*for="email-id"/);
 assert.deepEqual(formInputs(email),[{name:'email',value:'Case@example.com',form:'external',disabled:false,type:'hidden'}]);
 const otp=await render(OtpInput,{id:'code-id',label:'Code',name:'code',form:'external',length:4,modelValue:'１２٣',required:true,mask:true,'onUpdate:modelValue':v=>events.push(v)});
 const slots=inputTags(otp).filter(tag=>attr(tag,'data-index')!==undefined);
 assert.equal(slots.length,4);
 assert.deepEqual(slots.map(tag=>attr(tag,'value')),['1','2','3','']);
 assert.deepEqual(slots.map(tag=>attr(tag,'tabindex')),['0','-1','-1','-1']);
 for(const [index,slot] of slots.entries()){
  assert.equal(attr(slot,'id'),'code-id-'+index);assert.equal(attr(slot,'type'),'password');
  assert.equal(attr(slot,'aria-required'),'true');assert.equal(attr(slot,'form'),'external');
  assert.equal(attr(slot,'name'),undefined);
 }
 assert.deepEqual(formInputs(otp),[{name:'code',value:'123',form:'external',disabled:false,type:'hidden'}]);
 const tags=await render(TagInput,{label:'Tags',name:'tag',form:'external',modelValue:['Café','Vue'],disabled:true,'onUpdate:modelValue':v=>events.push(v)});
 assert.deepEqual(formInputs(tags),[
  {name:'tag',value:'Café',form:'external',disabled:true,type:'hidden'},
  {name:'tag',value:'Vue',form:'external',disabled:true,type:'hidden'},
 ]);
 assert.deepEqual(events,[]);
});
