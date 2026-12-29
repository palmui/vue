<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { IconPhotoOff } from '@tabler/icons-vue'
import { imageRevealLabel, imagePreviewPointer, resolveImageSource, type ImageColorRevealProps } from '@palmui/media'

const props = withDefaults(defineProps<ImageColorRevealProps>(), { animate: true })
const pinned = shallowRef(false)
const hovered = shallowRef(false)
const failed = shallowRef(false)
const label = computed(() => imageRevealLabel(props))
const source = computed(() => resolveImageSource(props.src))
const fallback = computed(() => !source.value || failed.value)

watch(() => props.src, () => {
  pinned.value = false
  failed.value = false
})

function preview(event: PointerEvent) {
  if (imagePreviewPointer(event)) hovered.value = true
}

function hideFailedImage(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  if (image.isConnected && image.getAttribute('src') === source.value) failed.value = true
}
</script>

<template>
  <button
    type="button"
    class="palm-ui-image-color-reveal"
    :aria-label="label"
    :aria-pressed="pinned"
    :data-preview="hovered || undefined"
    :data-fallback="fallback || undefined"
    :data-static="!animate || undefined"
    :style="{ '--palm-ui-image-color-reveal-aspect': aspectRatio }"
    @pointerenter="preview"
    @pointerleave="hovered = false"
    @pointercancel="hovered = false"
    @click="!$event.defaultPrevented && (pinned = !pinned)"
  >
    <span class="palm-ui-image-color-reveal__frame">
      <template v-if="!fallback">
        <img
          :key="`${src}:base`"
          class="palm-ui-image-color-reveal__image palm-ui-image-color-reveal__image--base"
          :src="source"
          :style="{ objectPosition: position }"
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          @error="hideFailedImage"
        />
        <img
          :key="`${src}:color`"
          class="palm-ui-image-color-reveal__image palm-ui-image-color-reveal__image--color"
          :src="source"
          :style="{ objectPosition: position }"
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          @error="hideFailedImage"
        />
      </template>
      <IconPhotoOff v-else class="palm-ui-image-color-reveal__fallback" :size="24" aria-hidden="true" />
      <span v-if="title || subtitle" class="palm-ui-image-color-reveal__caption" aria-hidden="true">
        <span v-if="title" class="palm-ui-image-color-reveal__title">{{ title }}</span>
        <span v-if="subtitle" class="palm-ui-image-color-reveal__subtitle">{{ subtitle }}</span>
      </span>
    </span>
  </button>
</template>
