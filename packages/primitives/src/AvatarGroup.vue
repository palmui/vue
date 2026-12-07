<script setup lang="ts">
import { computed } from 'vue'
import Avatar from './Avatar.vue'
import { avatarGroupPresentation, type AvatarGroupProps } from '@palmui/cards'

const { items, label = 'Участники', size = 'md', shape = 'circle', layout = 'stack', max, moreLabel } = defineProps<AvatarGroupProps>()
const presentation = computed(() => avatarGroupPresentation({items, label, size, shape, layout, max, moreLabel}))
const visible = computed(() => presentation.value.visible)
const hidden = computed(() => presentation.value.hidden)
const overflowName = computed(() => presentation.value.overflowName)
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
