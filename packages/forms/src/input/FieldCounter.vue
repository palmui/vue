<script setup lang="ts">
import { computed } from 'vue'
import type { FieldCounterMode } from '../types.js'
const props = defineProps<{ id: string; count: number; limit: number; mode: Exclude<FieldCounterMode, false> }>()
const ratio = computed(() => props.limit === 0 ? 1 : Math.min(1, props.count / props.limit))
const state = computed(() => props.count >= props.limit ? 'limit' : ratio.value >= 0.85 ? 'near' : undefined)
</script>
<template>
  <div class="palm-ui-field-counter" :data-mode="mode" :data-state="state">
    <span v-if="mode === 'progress'" class="palm-ui-field-counter__track" aria-hidden="true"><span class="palm-ui-field-counter__fill" :style="{ transform: `scaleX(${ratio})` }" /></span>
    <span :id="id" class="palm-ui-field-counter__text">{{ count }} / {{ limit }}</span>
    <span class="palm-ui-field-counter__status" role="status">{{ count >= limit ? `Достигнут лимит: ${limit} символов.` : '' }}</span>
  </div>
</template>
