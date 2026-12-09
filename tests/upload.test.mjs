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

test('server rendering does not start uploads or allocate preview URLs and uses controlled files over defaults',async()=>{
 const initial=new File(['old'],'old.txt',{type:'text/plain'}),image=new File(['image'],'portrait.png',{type:'image/png'}),document=new File(['text'],'<Report>.txt',{type:'text/plain'});
 const events=[],create=URL.createObjectURL,revoke=URL.revokeObjectURL;
 URL.createObjectURL=()=>{events.push('create URL');return 'blob:ssr-test'};
 URL.revokeObjectURL=()=>events.push('revoke URL');
 try{
  for(const [component,mode] of [[FileUpload,'field'],[FileDropzone,'dropzone'],[ImageUpload,'images']]){
   const file=mode==='images'?image:document;
   const html=await renderToString(createSSRApp({render:()=>h(component,{
    label:'Files',modelValue:[file],defaultValue:[initial],multiple:true,accept:'.png,.txt',disabled:true,autoUpload:true,
    upload:async()=>{events.push('upload')},'onUpdate:modelValue':v=>events.push(v),onSuccess:()=>events.push('success'),onReject:()=>events.push('reject'),
   })}));
   assert.match(html,new RegExp('data-mode="'+mode+'"'));
   assert.match(html,/role="group" aria-label="Files"/);
   const input=html.match(/<input\b[^>]*type="file"[^>]*>/)?.[0];
   assert.ok(input);assert.match(input,/accept="\.png,\.txt"/);
   for(const flag of ['hidden','multiple','disabled'])assert.match(input,new RegExp('\\s'+flag+'(?:[\\s=>])'));
   assert.equal((html.match(/data-upload-id=/g)??[]).length,1);
   assert.doesNotMatch(html,/old\.txt|<img\b|blob:ssr-test|role="progressbar"/);
   if(mode==='images')assert.match(html,/role="img" aria-label="portrait\.png"/);
   else {assert.match(html,/&lt;Report&gt;\.txt/);assert.doesNotMatch(html,/<Report>/);}
   const buttons=html.match(/<button\b[^>]*>/g)??[];
   assert.ok(buttons.length>=2);
   for(const button of buttons)assert.match(button,/\sdisabled(?:[\s=>])/);
   assert.deepEqual(events,[]);
  }
 }finally{URL.createObjectURL=create;URL.revokeObjectURL=revoke;}
});
