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
