# @palmui/vue-media

Vue 3 image interactions using independent @palmui/media presentation contracts. ImageColorReveal and ExpandingGallery retain SSR markup, keyboard interaction, pointer modality, safe image sources and controlled/uncontrolled panel selection. Use @palmui/tokens/palm.css, @palmui/styles/index.css and @palmui/media/styles.css. VideoEmbed, VideoPlaylist and VideoCard retain Vue-owned SSR markup and the shared media contracts. The player subtree and lazy Plyr/SDK lifecycle are owned exclusively by @palmui/media. VideoCard uses @palmui/vue-modal for modal playback. Import @palmui/modal/styles.css for video dialogs.

## Video components

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VideoEmbed, VideoPlaylist, VideoCard } from '@palmui/vue-media'
import '@palmui/tokens/palm.css'
import '@palmui/styles/index.css'
import '@palmui/modal/styles.css'
import '@palmui/media/styles.css'

const active = ref(false)
const selected = ref('first')
const items = [{ id: 'first', title: 'Preview', src: '/preview.mp4', duration: 120 }]
</script>

<template>
  <VideoEmbed v-model:active="active" src="/preview.mp4" mode="plyr" title="Preview" />
  <VideoPlaylist v-model="selected" :items="items" />
  <VideoCard title="Preview" src="/preview.mp4" variant="feature" playback="dialog" />
</template>
```

Source normalization, duration formatting, playlist selection/thumbnail preparation, selected-row reveal, card presentation and the player lifecycle come from the independent media package. No player or external SDK is created during SSR. Native and Plyr playback begin only when activated; autoplay remains subject to browser policy. The original component CSS stays in @palmui/media.

## Audio

`usePalmAudioPlayer(holder, player, mountAudioPlayer, options)` mounts the independent Audio view after Vue mounts an empty holder. The composable returns a shallow readonly ref to the original view and disposes it on unmount or changes to the holder, player or options. Use shallow refs for player instances. The consumer owns the audio player, waveform binding and source URLs. Import `@shelamkoff/audio/styles.css` followed by `@palmui/media/audio-player.css`.
