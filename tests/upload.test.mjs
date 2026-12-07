import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {FileUpload,FileDropzone,ImageUpload} from '@palmui/vue-upload';
import * as aggregate from '@palmui/vue';
test('public upload adapters preserve aggregate identity and SSR-safe selected files',async()=>{
 const file=new File(['text'],'document.txt',{type:'text/plain'});
 for(const [name,component] of Object.entries({FileUpload,FileDropzone,ImageUpload})){
  assert.equal(aggregate[name],component);
  const html=await renderToString(createSSRApp({render:()=>h(component,{label:name,defaultValue:[file]})}));
  assert.match(html,/type="file"/);assert.match(html,/document\.txt/);assert.match(html,/data-upload-id/);
 }
});
