<script setup lang="ts">
import { computed } from 'vue'
import { fieldCounter } from '@palmui/forms'
import type { FieldCounterMode } from '../types.js'
const props = withDefaults(defineProps<{ id: string; count: number; limit: number; mode: Exclude<FieldCounterMode, false>; limitMessage?: string | undefined }>(), {
  limitMessage: 'Достигнут лимит: {limit} символов.',
})
const presentation = computed(() => fieldCounter(props.count, props.limit))
const ratio = computed(() => presentation.value.ratio)
const state = computed(() => presentation.value.state)
</script>
<template>
  <div class="palm-ui-field-counter" :data-mode="mode" :data-state="state">
    <span v-if="mode === 'progress'" class="palm-ui-field-counter__track" aria-hidden="true"><span class="palm-ui-field-counter__fill" :style="{ transform: `scaleX(${ratio})` }" /></span>
    <span :id="id" class="palm-ui-field-counter__text">{{ count }} / {{ limit }}</span>
    <span class="palm-ui-field-counter__status" role="status">{{ count >= limit ? limitMessage.replaceAll('{limit}', String(limit)) : '' }}</span>
  </div>
</template>
