import test from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Field, Input, NumberInput, CurrencyInput } from '@palmui/vue-forms';
import { Popover, DropdownMenu, Tooltip } from '@palmui/vue-popover';
import { Select } from '@palmui/vue-select';
import * as aggregate from '@palmui/vue';
const render = (component, props={}, slots={}) => renderToString(createSSRApp({render:()=>h(component,props,slots)}));
test('new adapters are the same public exports as the aggregate',()=>{
 for(const [name,component] of Object.entries({Field,Input,NumberInput,CurrencyInput,Popover,DropdownMenu,Tooltip,Select})) assert.equal(aggregate[name],component,name);
});
test('field/input and numeric controls render without a browser',async()=>{
 const html=await render(Field,{label:'Amount'},{default:scope=>h(NumberInput,{id:scope.id,modelValue:2.5,name:'amount'})});
 assert.match(html,/Amount/);assert.match(html,/2\.5/);assert.match(html,/spinbutton/);
 assert.match(await render(Input,{modelValue:'Hello'}),/Hello/);
 assert.match(await render(CurrencyInput,{modelValue:12,currency:'USD',locale:'en-US'}),/12/);
});
test('popup and select rendering stays SSR-safe',async()=>{
 assert.match(await render(Popover,{label:'Open'}),/Open/);
 assert.match(await render(DropdownMenu,{groups:[{id:'one',items:[{id:'item',label:'Item'}]}],label:'Actions'}),/Actions/);
 assert.match(await render(Select,{modelValue:1,options:[{label:'One',value:1}]}),/One/);
});
