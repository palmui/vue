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
