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
