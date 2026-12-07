<script setup lang="ts">
import { computed } from 'vue'
import Avatar from './Avatar.vue'
import type { AvatarGroupProps } from './avatar.types.js'

const { items, label = 'Участники', size = 'md', shape = 'circle', layout = 'stack', max, moreLabel } = defineProps<AvatarGroupProps>()
const limit = computed(() => max === undefined || !Number.isFinite(max) ? items.length : Math.max(0, Math.trunc(max)))
const visible = computed(() => items.slice(0, limit.value))
const hidden = computed(() => items.slice(limit.value))
const overflowName = computed(() => {
  const count = hidden.value.length
  const caption = moreLabel?.(count) ?? `Ещё ${count}`
  const names = hidden.value.map(item => item.name.trim()).filter(Boolean).join(', ')
  return names ? `${caption}. ${names}` : caption
})
</script>

<template>
  <ul v-if="items.length" class="palm-ui-avatar-group" role="list" :aria-label="label" :data-layout="layout" :data-size="size">
    <li v-for="item in visible" :key="item.id" class="palm-ui-avatar-group__item" :title="item.name">
      <Avatar :name="item.name" :src="item.src" :fallback="item.fallback" :tone="item.tone"
        :size="size" :shape="shape" />
    </li>
    <li v-if="hidden.length" class="palm-ui-avatar-group__item" :title="overflowName">
      <span class="palm-ui-avatar palm-ui-avatar-group__overflow" :class="`palm-ui-avatar--${size}`" :data-shape="shape"
        role="img" :aria-label="overflowName">+{{ hidden.length }}</span>
    </li>
  </ul>
</template>
