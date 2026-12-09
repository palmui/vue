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

test('image reveal SSR renders both lazy decorative layers with the same source and accessible button name',async()=>{
 const html=await render(ImageColorReveal,{src:'/portrait.svg',title:'Portrait',subtitle:'Detail',label:'Reveal portrait',animate:false});
 const button=html.match(/<button\b[^>]*>/)?.[0];
 assert.ok(button);
 assert.match(button,/aria-label="Reveal portrait"/);assert.match(button,/aria-pressed="false"/);assert.match(button,/data-static="true"/);
 assert.doesNotMatch(button,/data-fallback|data-preview/);
 const images=html.match(/<img\b[^>]*>/g)??[];
 assert.equal(images.length,2);
 for(const image of images){assert.match(image,/src="\/portrait\.svg"/);assert.match(image,/\salt(?:=""|=\'\'|(?=\s|\/?>))/);assert.match(image,/loading="lazy"/);}
 assert.match(images[0],/image--base/);assert.match(images[1],/image--color/);
 assert.doesNotMatch(html,/palm-ui-image-color-reveal__fallback/);
});
test('gallery SSR resolves explicit and fallback IDs, associates exactly the expanded description and escapes text',async()=>{
 const items=[{id:'one',title:'One',description:'First',image:'/one.svg'},{id:'two',title:'Two',description:'<Second>',image:'javascript:alert(1)'}];
 const events=[];
 for(const [modelValue,defaultValue,selected] of [['two','one','Two'],['missing','two','One'],[undefined,'two','Two']]){
  const html=await render(ExpandingGallery,{items,modelValue,defaultValue,label:'Panels',orientation:'vertical','onUpdate:modelValue':value=>events.push(value)});
  assert.match(html,/data-orientation="vertical"/);assert.match(html,/role="group" aria-label="Panels"/);
  const buttons=html.match(/<button\b[^>]*>/g)??[];
  assert.equal(buttons.length,2);
  assert.equal(buttons.filter(button=>button.includes('aria-pressed="true"')).length,1);
  const active=buttons.find(button=>button.includes('aria-pressed="true"'));
  assert.ok(active.includes('aria-label="'+selected+'"'));
  const descriptionId=active.match(/aria-describedby="([^"]+)"/)?.[1];
  assert.ok(descriptionId);
  assert.ok(html.includes('id="'+descriptionId+'"'));
  assert.equal(buttons.filter(button=>button.includes('aria-describedby=')).length,1);
  const images=html.match(/<img\b[^>]*>/g)??[];
  assert.equal(images.length,1);assert.match(images[0],/src="\/one\.svg"/);
  assert.match(html,/&lt;Second&gt;/);
  assert.doesNotMatch(html,/javascript:alert/);
 }
 assert.deepEqual(events,[]);
 const empty=await render(ExpandingGallery,{items:[]});
 assert.doesNotMatch(empty,/palm-ui-expanding-gallery|<button\b|<img\b/);
});
