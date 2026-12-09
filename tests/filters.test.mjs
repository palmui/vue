import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {DataFilters,compileFilter,emptyFilter} from '@palmui/vue-filters';
import * as aggregate from '@palmui/vue';
import * as core from '@palmui/filters';
test('public DataFilters adapter preserves aggregate identity and SSR-safe filter chips',async()=>{
 assert.equal(aggregate.DataFilters,DataFilters);assert.equal(compileFilter,core.compileFilter);assert.equal(emptyFilter,core.emptyFilter);
 const fields=[{id:'date',label:'Date',type:'date'},{id:'amount',label:'Amount',type:'number'}];
 const modelValue={combinator:'and',rules:[{kind:'rule',id:'r',field:'date',operator:'eq',value:'2026-07-12'}]};
 const html=await renderToString(createSSRApp({render:()=>h(DataFilters,{fields,modelValue,locale:'en-US'})}));
 assert.match(html,/Date:/);assert.match(html,/Jul 12, 2026/);assert.match(html,/palm-ui-data-filters__chip-edit/);
});

test('SSR filter chip limit preserves model order and disabled controls without opening an editor',async()=>{
 const fields=[{id:'title',label:'Title',type:'text'},{id:'amount',label:'Amount',type:'number'},{id:'active',label:'Active',type:'boolean'}];
 const modelValue=Object.freeze({combinator:'and',rules:Object.freeze([
  Object.freeze({kind:'rule',id:'a',field:'title',operator:'eq',value:'<Title>'}),
  Object.freeze({kind:'rule',id:'b',field:'amount',operator:'eq',value:42}),
  Object.freeze({kind:'rule',id:'c',field:'active',operator:'eq',value:true}),
 ])});
 const events=[];
 const render=props=>renderToString(createSSRApp({render:()=>h(DataFilters,{fields,modelValue,locale:'en-US',labels:{edit:'Edit',remove:'Remove',filters:'Filters',add:'Add',clear:'Clear'},'onUpdate:modelValue':v=>events.push(v),onApply:v=>events.push(v),...props})}));
 const tags=(html,cls)=>(html.match(/<button\b[^>]*>/g)??[]).filter(tag=>tag.includes(cls));
 for(const variant of ['conditions','fields']){
  const html=await render({variant,maxChips:2,disabled:true});
  const edit=tags(html,'palm-ui-data-filters__chip-edit'),remove=tags(html,'palm-ui-data-filters__remove');
  assert.equal(edit.length,2);assert.equal(remove.length,2);
  assert.match(edit[0],/aria-label="Edit [^"]*Title[^"]*&lt;Title&gt;/);
  assert.match(edit[1],/aria-label="Edit [^"]*Amount[^"]*42/);
  assert.doesNotMatch(html,/<Title>/);
  for(const tag of [...edit,...remove])assert.match(tag,/\sdisabled(?:[\s=>])/);
  for(const tag of edit){assert.match(tag,/aria-expanded="false"/);assert.doesNotMatch(tag,/aria-controls=/);}
  const more=(html.match(/<button\b[^>]*>/g)??[]).find(tag=>tag.includes('aria-label="Filters +1"'));
  assert.ok(more);assert.match(more,/\sdisabled(?:[\s=>])/);
  assert.doesNotMatch(html,/palm-ui-data-filters__popup|palm-ui-filter-calendar-host/);
 }
 const all=await render({maxChips:0});
 assert.equal(tags(all,'palm-ui-data-filters__chip-edit').length,3);
 assert.doesNotMatch(all,/aria-label="Filters \+1"/);
 assert.deepEqual(events,[]);
 assert.equal(modelValue.rules[0].value,'<Title>');assert.equal(modelValue.rules.length,3);
});
