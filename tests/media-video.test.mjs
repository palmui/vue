import test from 'node:test'
import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { VideoEmbed, VideoPlaylist, VideoCard } from '@palmui/vue-media'
import * as aggregate from '@palmui/vue'

const render = (component, props) => renderToString(createSSRApp({render:()=>h(component,props)}))
test('video adapters are exported directly and through the aggregate without a DOM', async () => {
  assert.equal(aggregate.VideoEmbed, VideoEmbed)
  assert.equal(aggregate.VideoPlaylist, VideoPlaylist)
  assert.equal(aggregate.VideoCard, VideoCard)
  const html = await render(VideoEmbed,{src:'https://youtu.be/jNQXAC9IVRw',title:'<Preview>',duration:'PT1M2S',showTitle:true})
  assert.match(html,/data-provider="youtube"/)
  assert.match(html,/Play video: &lt;Preview&gt;/)
  assert.match(html,/1:02/)
  assert.match(html,/https:\/\/i\.ytimg\.com\/vi\/jNQXAC9IVRw\/hqdefault\.jpg/)
  assert.doesNotMatch(html,/<iframe\b|<video\b/)
  for (const mode of ['enhanced','plyr']) {
    const active = await render(VideoEmbed,{src:'/preview.mp4',active:true,mode})
    assert.match(active,/data-loading/)
    assert.doesNotMatch(active,/<iframe\b|<video\b|<script\b/)
  }
  const invalid = await render(VideoEmbed,{src:'javascript:alert(1)'})
  assert.match(invalid,/Video unavailable/)
  assert.doesNotMatch(invalid,/<button\b/)
})
test('playlist SSR uses shared fallback, duration and thumbnail models', async () => {
  const items = [{id:'a',title:'Alpha',src:'/a.mp4',duration:'PT1M2S'},{id:'b',title:'Beta',src:'/b.mp4'}]
  const html = await render(VideoPlaylist,{items,modelValue:'missing',layout:'bottom'})
  assert.match(html,/Play video: Alpha/)
  assert.match(html,/data-layout="bottom"/)
  assert.match(html,/2 videos/)
  assert.match(html,/aria-current="true"/)
  assert.match(html,/1:02/)
  assert.doesNotMatch(html,/<video\b|<iframe\b/)
  assert.match(await render(VideoPlaylist,{items:[],labels:{empty:'Nothing'}}),/Nothing/)
})
test('card SSR preserves presentation aliases and rejects executable links', async () => {
  const card = await render(VideoCard,{title:'Card',src:'/preview.mp4',variant:'outline',duration:62,playback:'dialog'})
  assert.match(card,/data-variant="feature"/)
  assert.match(card,/Watch/)
  assert.match(card,/1:02/)
  assert.doesNotMatch(card,/<video\b|<iframe\b/)
  const link = await render(VideoCard,{title:'Card',href:'javascript:alert(1)'})
  assert.match(link,/<button\b/)
  assert.doesNotMatch(link,/href="javascript:/)
})
