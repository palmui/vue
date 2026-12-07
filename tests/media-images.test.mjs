import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {ImageColorReveal,ExpandingGallery} from '@palmui/vue-media';
import * as aggregate from '@palmui/vue';
const render=(component,props)=>renderToString(createSSRApp({render:()=>h(component,props)}));
test('image adapters are publicly exported, SSR safe and reject unsafe sources',async()=>{
 assert.equal(aggregate.ImageColorReveal,ImageColorReveal);assert.equal(aggregate.ExpandingGallery,ExpandingGallery);
 const reveal=await render(ImageColorReveal,{src:'javascript:alert(1)',title:'<safe>',subtitle:'Image'});
 assert.match(reveal,/data-fallback/);assert.match(reveal,/&lt;safe&gt;/);assert.doesNotMatch(reveal,/<img\s/);
 const gallery=await render(ExpandingGallery,{items:[{id:'one',title:'One',description:'First'},{id:'two',title:'Two',description:'Second'}],modelValue:'two'});
 assert.match(gallery,/aria-label="Two" aria-pressed="true"/);assert.match(gallery,/aria-label="One" aria-pressed="false"/);
});
