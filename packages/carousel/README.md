# @palmui/vue-carousel

Vue image carousel with configurable layouts, transitions, navigation and autoplay.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/carousel/styles.css';
```

Use the compatible @shelamkoff/carousel 1.0.0 engine archive documented by [Palm UI Carousel](https://github.com/palmui/carousel). Given the referenced image files:

```vue
<script setup lang="ts">
import { Carousel, type CarouselItem } from '@palmui/vue-carousel';
const items: CarouselItem[] = [{ id: 'one', src: '/one.jpg', alt: 'First photo' }, { id: 'two', src: '/two.jpg', alt: 'Second photo' }];
</script>

<template>
  <Carousel :items="items" :loop="true" indicator="dots" />
</template>
```

## API

CarouselProps and CarouselItem are shared with @palmui/carousel; see its README for the full option groups, supported transition values and semantics. Each item requires id, src and alt; use distinct IDs.

Vue defaults include label Carousel, arrows auto, arrowPosition inside, indicator dots, thumbnailPosition bottom, progress none, horizontal orientation, standard layout, slidesPerView and slidesPerScroll 1, gap 12, transition slide (400 ms), mouseDrag true, autoplayMode interval (7000 ms), scrollDirection forward, pauseOnHover and pauseOnFocus true. Autoplay and looping are optional. The exported CAROUSEL_TRANSITIONS array enumerates supported transition names. Server rendering retains a media fallback; engine interaction starts on the client.

**Reference:** [carousel](https://github.com/palmui/palmui.github.io/blob/main/docs/components/carousel.md) · [Native API](https://github.com/palmui/carousel)

License: UNLICENSED.
