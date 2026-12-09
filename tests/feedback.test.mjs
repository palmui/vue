import test from 'node:test';
import assert from 'node:assert/strict';
import {createSSRApp,h} from 'vue';
import {renderToString} from 'vue/server-renderer';
import {Timeline,Tour,CookieConsent,SetupChecklist,RouteProgress,NotificationBell,CommentSubscriptionButton,Poll} from '@palmui/vue-feedback';
import * as aggregate from '@palmui/vue';
const render=(component,props)=>renderToString(createSSRApp({render:()=>h(component,props)}));
test('feedback aggregate exports and SSR render without browser resources',async()=>{
 for(const [name,component] of Object.entries({Timeline,Tour,CookieConsent,SetupChecklist,RouteProgress,NotificationBell,CommentSubscriptionButton,Poll}))assert.equal(aggregate[name],component);
 assert.match(await render(NotificationBell,{count:100,max:99}),/99\+/);
 assert.match(await render(RouteProgress,{active:true,delay:0,value:42}),/aria-valuenow="42"/);
 assert.match(await render(Timeline,{items:[{id:'one',title:'One',date:'2026-07-15T12:00:00Z'}],groupByDay:true,timeZone:'UTC',locale:'en',now:'2026-07-15T14:00:00Z'}),/today/);
 assert.match(await render(SetupChecklist,{items:[{id:'one',title:'One',done:true},{id:'two',title:'Two'}]}),/1 \/ 2/);
});

test('poll SSR uses shared largest-remainder percentages',async()=>{
 const html=await render(Poll,{question:'Choose',options:[{id:'a',label:'A',votes:1},{id:'b',label:'B',votes:1},{id:'c',label:'C',votes:1}],showResults:true,locale:'en'});
 assert.match(html,/34%/);assert.equal((html.match(/33%/g)??[]).length,2);
});

test('poll SSR assigns each percentage to its own option and formats the exact large total',async()=>{
 const labels={results:'Results',selected:'Your vote',total:'Total',pending:'Sending',empty:'Nothing'};
 const options=[{id:'a',label:'A',votes:1},{id:'b',label:'B',votes:1},{id:'c',label:'C',votes:1}];
 const events=[];
 const html=await render(Poll,{question:'Choose',options,modelValue:'b',locale:'en-US',labels,'onUpdate:modelValue':v=>events.push(v),onVote:v=>events.push(v)});
 // Vue surrounds SSR slot content with fragment comments. They are not
 // part of the rendered label; strip comments only, not text or elements.
 const rows=[...html.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/g)].map(([,attrs,body])=>({
  selected:/\sdata-selected(?:[\s=>]|$)/.test(attrs),
  label:body.match(/class="palm-ui-poll__label"[^>]*>([^<]*)</)?.[1],
  percent:body.match(/class="palm-ui-poll__percent"[^>]*>([^<]*)</)?.[1],
  mark:body.includes('Your vote'),
 }));
 assert.deepEqual(rows,[{selected:false,label:'A',percent:'34%',mark:false},{selected:true,label:'B',percent:'33%',mark:true},{selected:false,label:'C',percent:'33%',mark:false}]);
 assert.match(html,/role="group" aria-label="Results"/);
 assert.match(html,/Total <strong>3<\/strong>/);
 assert.doesNotMatch(html,/<button\b/);
 const n=Number.MAX_SAFE_INTEGER;
 const large=await render(Poll,{question:'Choose',options:[{id:'a',label:'A',votes:n},{id:'b',label:'B',votes:n-1}],locale:'en-US',showResults:true,labels});
 assert.match(large,/Total <strong>18,014,398,509,481,981<\/strong>/);
 assert.equal((large.match(/class="palm-ui-poll__percent">50%/g)??[]).length,2);
 assert.doesNotMatch(large,/data-selected|Your vote|<button\b/);
 assert.deepEqual(events,[]);
});
test('poll SSR distinguishes native disabled options from an ARIA pending gate',async()=>{
 const options=[{id:'a',label:'A'},{id:'b',label:'B',disabled:true}];
 const html=await render(Poll,{question:'Choose',options,pending:true,labels:{pending:'Sending'}});
 const controls=html.match(/<button\b[^>]*>/g)??[];
 assert.equal(controls.length,2);
 for(const [index,tag] of controls.entries()){
  assert.match(tag,/aria-disabled="true"/);
  assert.equal(/\sdisabled(?:[\s=>])/.test(tag),index===1);
  const target=tag.match(/aria-labelledby="([^"]+)"/)?.[1];
  assert.ok(target);assert.ok(html.includes('id="'+target+'"'));
 }
 assert.match(html,/aria-busy="true"/);
 assert.match(html,/role="status">Sending</);
 assert.doesNotMatch(html,/palm-ui-poll__percent|palm-ui-poll__footer/);
});
