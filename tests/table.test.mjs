import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {Table} from '@palmui/vue-table';
import {Table as Aggregate} from '@palmui/vue';
test('table renders SSR data in stable sorted order and exposes the public aggregate',async()=>{
 assert.equal(Table,Aggregate);
 const rows=[{id:1,value:'item10'},{id:2,value:'item2'},{id:3,value:null}];
 const html=await renderToString(createSSRApp({render:()=>h(Table,{caption:'Records',rows,rowKey:r=>r.id,columns:[{key:'value',label:'Value',sortable:true,value:r=>r.value}],sort:{key:'value',direction:'ascending'},selectedKeys:[2,99],selectable:true})}));
 assert.match(html,/aria-sort="ascending"/);assert.ok(html.indexOf('item2')<html.indexOf('item10'));assert.match(html,/data-selected/);
});

test('SSR distinguishes typed row IDs, sorts actual tbody rows and preserves off-page selection semantics',async()=>{
 const rows=Object.freeze([
  Object.freeze({id:1,value:'item10'}),Object.freeze({id:'1',value:'item2'}),
  Object.freeze({id:3,value:null}),Object.freeze({id:4,value:'item2'}),
 ]);
 const events=[];
 const render=props=>renderToString(createSSRApp({render:()=>h(Table,{
  rows,caption:'Records',rowKey:row=>row.id,columns:[{key:'value',label:'Value',sortable:true,value:row=>row.value}],
  selectable:true,selectedKeys:[99,'1'],'onUpdate:selectedKeys':keys=>events.push(keys),...props,
 })}));
 const read=html=>{
  const body=html.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/)?.[1];
  assert.ok(body);
  return [...body.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g)].map(([,attrs,content])=>{
   const input=content.match(/<input\b[^>]*type="checkbox"[^>]*>/)?.[0];
   assert.ok(input);
   return {
    key:attrs.match(/data-table-row-key="([^"]+)"/)?.[1],
    selected:/\sdata-selected(?:[\s=>]|$)/.test(attrs),
    checked:/\schecked(?:[\s=>])/.test(input),
   };
  });
 };
 const expected=keys=>keys.map(key=>({key,selected:key==='string:1',checked:key==='string:1'}));
 for(const [props,order,sort] of [
  [{sort:{key:'value',direction:'ascending'}},['string:1','number:4','number:1','number:3'],'ascending'],
  [{sort:{key:'value',direction:'descending'}},['number:1','string:1','number:4','number:3'],'descending'],
  [{sort:{key:'value',direction:'ascending'},sortMode:'manual'},['number:1','string:1','number:3','number:4'],'ascending'],
  [{},['number:1','string:1','number:3','number:4'],undefined],
 ]){
  const html=await render(props);
  assert.deepEqual(read(html),expected(order));
  const sorted=(html.match(/<th\b[^>]*aria-sort="[^"]+"[^>]*>/g)??[]);
  assert.equal(sorted.length,sort?1:0);
  if(sort)assert.ok(sorted[0].includes('aria-sort="'+sort+'"'));
  const header=html.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/)?.[1];
  const checkbox=header?.match(/<input\b[^>]*type="checkbox"[^>]*>/)?.[0];
  assert.ok(checkbox);assert.doesNotMatch(checkbox,/\schecked(?:[\s=>])/);
 }
 const empty=await render({rows:[],emptyLabel:'Nothing here'});
 assert.doesNotMatch(empty,/data-table-row-key=/);
 assert.match(empty,/<td\b[^>]*colspan="2"[^>]*>/);
 assert.match(empty,/Nothing here/);
 assert.deepEqual(events,[]);
});
