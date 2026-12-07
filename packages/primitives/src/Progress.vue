<script setup lang="ts">
import { computed } from 'vue'
import { progressValue } from '@palmui/feedback'
import type { ProgressProps } from './types.js'

const { value = null, max = 100, buffer, segments = 10, variant = 'bar', size = 'md', tone = 'accent', label = 'Прогресс', showValue = false } = defineProps<ProgressProps>()
const normalized = computed(() => progressValue({ value, max, buffer, segments }))
const limit = computed(() => normalized.value.limit)
const bounded = computed(() => normalized.value.bounded)
const ratio = computed(() => normalized.value.ratio)
const buffered = computed(() => normalized.value.buffered)
const parts = computed(() => normalized.value.parts)
const percent = computed(() => normalized.value.percent)
</script>

<template>
  <div class="palm-ui-progress" role="progressbar" :aria-label="label" :aria-valuemin="0" :aria-valuemax="limit" :aria-valuenow="bounded"
    :data-variant="variant" :data-size="size" :data-tone="tone" :data-indeterminate="bounded === undefined || undefined"
    :style="{ '--palm-ui-progress-value': ratio, '--palm-ui-progress-buffer': buffered }">
    <template v-if="variant === 'ring'">
      <svg class="palm-ui-progress__ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle class="palm-ui-progress__ring-track" cx="20" cy="20" r="17" />
        <circle class="palm-ui-progress__ring-fill" cx="20" cy="20" r="17" pathLength="100"
          :opacity="bounded === 0 ? 0 : undefined"
          :stroke-dasharray="bounded === undefined ? '25 100' : `${ratio * 100} 100`" />
      </svg>
      <span v-if="showValue && bounded !== undefined" class="palm-ui-progress__value" aria-hidden="true">{{ percent }}</span>
    </template>
    <template v-else>
      <div class="palm-ui-progress__track" aria-hidden="true">
        <template v-if="variant === 'segmented' && bounded !== undefined">
          <span v-for="part in parts" :key="part" class="palm-ui-progress__segment" :data-filled="part <= normalized.filled || undefined" />
        </template>
        <template v-else>
          <span v-if="buffered !== undefined" class="palm-ui-progress__buffer" />
          <span class="palm-ui-progress__fill" />
        </template>
      </div>
      <span v-if="showValue && bounded !== undefined" class="palm-ui-progress__value" aria-hidden="true">{{ percent }}</span>
    </template>
  </div>
</template>
