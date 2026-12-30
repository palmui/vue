# @palmui/vue-media

Vue video embeds, playlists and cards, interactive image panels and an Audio player composable.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/modal/styles.css';
import '@palmui/media/styles.css';
```

Given a video file at /preview.mp4:

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { VideoEmbed, VideoPlaylist, VideoCard } from '@palmui/vue-media';
const active = ref(false);
const selected = ref('first');
const items = [{ id: 'first', title: 'Preview', src: '/preview.mp4', duration: 120 }];
</script>

<template>
  <VideoEmbed v-model:active="active" src="/preview.mp4" mode="enhanced" title="Preview" />
  <VideoPlaylist v-model="selected" :items="items" />
  <VideoCard title="Preview" src="/preview.mp4" variant="feature" playback="dialog" />
</template>
```

## API overview

| Component | Consumer contract |
| --- | --- |
| VideoEmbed | src, provider (youtube/vimeo/file), mode (native/enhanced), title, showTitle, poster, duration, ratio, labels, v-model:active and play({provider, src}). |
| VideoPlaylist | items, modelValue/defaultValue, title, layout and presentation options; update:modelValue(id). |
| VideoCard | Card props, including title, src, variant, layout, playback; click(MouseEvent). |
| ImageColorReveal | src, title, subtitle, label, position, aspectRatio, animate (true). |
| ExpandingGallery | items with unique string id, title and optional description/image/imagePosition; modelValue/defaultValue, horizontal/vertical orientation, label, animate; update:modelValue(id). |

Video providers and the enhanced Video.js controls load on activation. Autoplay follows browser policy. Existing `mode="plyr"` props are accepted as an alias. See the native package for source, selection and playback contracts.

### Audio

Use the independent [Audio engine](https://github.com/Shelamkoff/audio); import @shelamkoff/audio/styles.css followed by @palmui/media/audio-player.css. In component setup, call `usePalmAudioPlayer(holder, player, mountAudioPlayer, options)` with a template ref to an empty holder, an application-owned player (or shallow ref), the engine's view factory and options. The composable returns a shallow readonly view ref; it is null before mount, and cleans up the view when inputs change or the component unmounts. The application owns the player, waveform binding and media URLs; release views before destroying the player.

**Reference:** [video-embed](https://github.com/palmui/palmui.github.io/blob/main/docs/components/video-embed.md) · [video-playlist](https://github.com/palmui/palmui.github.io/blob/main/docs/components/video-playlist.md) · [video-card](https://github.com/palmui/palmui.github.io/blob/main/docs/components/video-card.md) · [image-color-reveal](https://github.com/palmui/palmui.github.io/blob/main/docs/components/image-color-reveal.md) · [expanding-gallery](https://github.com/palmui/palmui.github.io/blob/main/docs/components/expanding-gallery.md) · [audio-player](https://github.com/palmui/palmui.github.io/blob/main/docs/components/audio-player.md) · [Native API](https://github.com/palmui/media)

License: UNLICENSED.
