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
