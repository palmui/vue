import test from 'node:test'
import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { Carousel } from '@palmui/vue-carousel'
import { Carousel as AggregateCarousel } from '@palmui/vue'
test('carousel adapter identity and SSR fallback', async () => {
 assert.equal(Carousel,AggregateCarousel)
 const html=await renderToString(createSSRApp({render:()=>h(Carousel,{items:[{id:'one',src:'/photo.svg',alt:'Photo',title:'Title'}]})}))
 assert.match(html,/palm-ui-carousel/)
 assert.match(html,/src="\/photo.svg"/)
 assert.match(html,/Title/)
})

test('SSR exposes only the first slide fallback, preserves literal captions and omits playback controls',async()=>{
 const items=Object.freeze([
  Object.freeze({id:'first',src:'/first.svg',alt:'First photo',title:'<b>First</b>',description:'<i>Description</i>'}),
  Object.freeze({id:'second',src:'/second.svg',alt:'Second photo',title:'Second'}),
 ])
 const html=await renderToString(createSSRApp({render:()=>h(Carousel,{items,layout:'expand',indicator:'counter',autoplay:true,autoplayMode:'continuous',counter:true,arrows:'never'})}))
 assert.match(html,/data-indicator="counter"/)
 assert.match(html,/data-arrows="never"/)
 const images=html.match(/<img\b[^>]*>/g)??[]
 assert.equal(images.length,1)
 assert.match(images[0],/\bsrc="\/first\.svg"/)
 assert.match(images[0],/\balt="First photo"/)
 assert.doesNotMatch(html,/second\.svg|Second photo|carousel__play-pause|carousel__controls/)
 assert.match(html,/aria-live="polite"/)
 assert.match(html,/aria-atomic="true"/)
 assert.match(html,/&lt;b&gt;First&lt;\/b&gt;/)
 assert.match(html,/&lt;i&gt;Description&lt;\/i&gt;/)
 assert.doesNotMatch(html,/<b>First<\/b>|<i>Description<\/i>/)
 const empty=await renderToString(createSSRApp({render:()=>h(Carousel,{items:[],autoplay:true})}))
 assert.doesNotMatch(empty,/palm-ui-carousel|<img\b|<button\b/)
})
