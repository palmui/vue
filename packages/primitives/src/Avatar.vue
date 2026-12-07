<script setup lang="ts">
import { IconUser } from '@tabler/icons-vue'
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import type { AvatarProps } from './avatar.types.js'

const { name = '', src = '', fallback = '', size = 'md', shape = 'circle', tone } = defineProps<AvatarProps>()
const label = computed(() => name.trim())
const source = computed(() => src?.trim() ?? '')
const initials = computed(() => {
  const custom = fallback.trim()
  if (custom || !label.value) return custom
  const words = label.value.normalize().split(/\s+/)
  const first = Array.from(words[0] ?? '')[0] ?? ''
  const last = words.length > 1 ? Array.from(words.at(-1) ?? '')[0] ?? '' : ''
  return `${first}${last}`.toUpperCase()
})

const photo = useTemplateRef<HTMLImageElement>('photo')
const state = shallowRef<'pending' | 'loaded' | 'error'>('pending')
watch(source, () => { state.value = 'pending' }, { flush: 'sync' })

function updatePhoto(element: HTMLImageElement | null, loaded: boolean) {
  if (element && element === photo.value && element.getAttribute('src') === source.value) state.value = loaded ? 'loaded' : 'error'
}

// Cached images can finish before Vue attaches the load handler during hydration.
watch(photo, element => {
  if (element?.complete) updatePhoto(element, element.naturalWidth > 0)
}, { flush: 'post' })
</script>

<template>
  <span class="palm-ui-avatar" :class="[`palm-ui-avatar--${size}`, tone && `palm-ui-tone--${tone}`]"
    :data-shape="shape" :data-tone="tone" :role="label ? 'img' : undefined" :aria-label="label || undefined">
    <span v-if="state !== 'loaded'" class="palm-ui-avatar__fallback" aria-hidden="true">
      <template v-if="initials">{{ initials }}</template>
      <IconUser v-else class="palm-ui-avatar__icon" />
    </span>
    <img v-if="source && state !== 'error'" :key="source" ref="photo" class="palm-ui-avatar__image"
      :data-loaded="state === 'loaded' || undefined" :src="source" alt="" decoding="async" draggable="false"
      @load="updatePhoto($event.currentTarget as HTMLImageElement, true)"
      @error="updatePhoto($event.currentTarget as HTMLImageElement, false)" />
  </span>
</template>
