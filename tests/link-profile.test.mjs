import test from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp,h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Link } from '@palmui/vue-popover';
import { ProfileCard } from '@palmui/vue-primitives';
import * as aggregate from '@palmui/vue';
const render=(component,props,slots)=>renderToString(createSSRApp({render:()=>h(component,props,slots)}));
test('link exports and SSR preserve native semantics without browser globals',async()=>{
  assert.equal(aggregate.Link,Link);
  const html=await render(Link,{href:'/docs',target:'_blank',rel:'nofollow opener',external:true,preview:true,'aria-current':'page'},{default:()=>'<Docs>'});
  assert.match(html,/rel="nofollow noopener"/);
  assert.match(html,/href="\/docs"/);
  assert.match(html,/aria-current="page"/);
  assert.match(html,/&lt;Docs&gt;/);
  assert.doesNotMatch(html,/palm-ui-link-preview__popup/);
});
test('profile card exports accessible saved state and safe text in SSR',async()=>{
  assert.equal(aggregate.ProfileCard,ProfileCard);
  const html=await render(ProfileCard,{name:'<Profile>',verified:true,verifiedLabel:'Verified',saved:true,saveLabel:'Save',stats:[{label:'Rating',value:4.9,kind:'rating'}]});
  assert.match(html,/<article[^>]+aria-labelledby=/);
  assert.match(html,/&lt;Profile&gt;/);
  assert.match(html,/aria-label="Verified"/);
  assert.match(html,/aria-pressed="true"/);
  assert.match(html,/4\.9/);
  assert.match(html,/palm-ui-profile-card__placeholder/);
});
