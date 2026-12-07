<script setup lang="ts">
import type { BadgeProps } from './types.js'
const { tone } = defineProps<BadgeProps>()
</script>

<template>
  <span class="palm-ui-badge" :class="tone ? ['palm-ui-badge--tone', `palm-ui-tone--${tone}`] : 'palm-ui-badge--neutral'"><slot /></span>
</template>
