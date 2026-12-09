import test from 'node:test';import assert from 'node:assert/strict';import {createSSRApp,h} from 'vue';import {renderToString} from 'vue/server-renderer';import {ProfileCard} from '@palmui/vue-cards';import {ProfileCard as PrimitiveCard} from '@palmui/vue-primitives';import {ColorPicker} from '@palmui/vue-color-picker';import * as aggregate from '@palmui/vue';
test('card and color adapters export identical component instances and shared normalization in SSR',async()=>{assert.equal(ProfileCard,PrimitiveCard);assert.equal(aggregate.ProfileCard,ProfileCard);assert.equal(aggregate.ColorPicker,ColorPicker);const render=(component,props)=>renderToString(createSSRApp({render:()=>h(component,props)}));assert.match(await render(ProfileCard,{name:'Name',imageSrc:' /a.svg '}),/src="\/a.svg"/);assert.match(await render(ColorPicker,{modelValue:'#F00',label:'Color'}),/#ff0000/);});

const render=(component,props)=>renderToString(createSSRApp({render:()=>h(component,props)}));
test('color SSR normalizes the model without emitting and labels the actual closed trigger',async()=>{
 const events=[];
 const html=await render(ColorPicker,{modelValue:'#F008',label:'Акцент',locale:'ru',readonly:true,disabled:false,'onUpdate:modelValue':value=>events.push(value)});
 const trigger=html.match(/<button\b[^>]*>/)?.[0];
 assert.ok(trigger);
 assert.match(trigger,/aria-label="Акцент #ff000088"/);
 assert.match(trigger,/aria-disabled="true"/);
 assert.match(trigger,/aria-expanded="false"/);
 assert.doesNotMatch(trigger,/\sdisabled(?:[\s=>]|$)/);
 assert.doesNotMatch(trigger,/aria-controls=/);
 assert.doesNotMatch(html,/role="dialog"|oe-color-sv/);
 assert.deepEqual(events,[]);
 const empty=await render(ColorPicker,{modelValue:'not a color',locale:'en',disabled:true});
 const disabled=empty.match(/<button\b[^>]*>/)?.[0];
 assert.ok(disabled);
 assert.match(disabled,/aria-label="Color No color"/);
 assert.match(disabled,/\sdisabled(?:[\s=>]|$)/);
 assert.match(empty,/palm-ui-color-picker__swatch--empty/);
 assert.doesNotMatch(empty,/role="dialog"/);
});
test('profile SSR distinguishes a caller-supplied empty alt from fallback and preserves saved state',async()=>{
 const html=await render(ProfileCard,{name:'<Profile>',imageSrc:' /a.svg ',imageAlt:'',saved:true,saveLabel:'Save',verified:false});
 const photo=html.match(/<img\b[^>]*>/)?.[0];
 assert.ok(photo);assert.match(photo,/src="\/a\.svg"/);assert.match(photo,/\salt(?:=""|=\'\'|(?=\s|\/?>))/);
 assert.doesNotMatch(html,/palm-ui-profile-card__placeholder|palm-ui-profile-card__verified/);
 assert.match(html,/&lt;Profile&gt;/);
 const heading=html.match(/<h2\b[^>]*\bid="([^"]+)"/)?.[1];
 assert.ok(heading);
 assert.ok(html.includes('aria-labelledby="'+heading+'"'));
 assert.match(html,/<button\b[^>]*aria-pressed="true"/);
 const fallback=await render(ProfileCard,{name:'Name',imageSrc:'   ',saved:false});
 assert.doesNotMatch(fallback,/<img\b/);assert.match(fallback,/palm-ui-profile-card__placeholder/);
 assert.match(fallback,/<button\b[^>]*aria-pressed="false"/);
});
