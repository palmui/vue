<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue'
import type { SpinnerProps } from './types.js'

const { active = true, variant = 'ring', size = 'md', tone = 'current', delay = 0, label = 'Загрузка', speed = 1 } = defineProps<SpinnerProps>()
const delayMs = (wait: number) => Number.isFinite(wait) && wait > 0 ? Math.min(wait, 2_147_483_647) : 0
const visible = shallowRef(active && delayMs(delay) === 0)
const duration = computed(() => {
  const seconds = speed > 0 && Number.isFinite(speed) ? 1 / speed : 1
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 1
})
onMounted(() => {
  watch([() => active, () => delay], ([running, wait], _, onCleanup) => {
    const ms = delayMs(wait)
    visible.value = running && ms === 0
    if (!running || visible.value) return
    const timer = setTimeout(() => { visible.value = true }, ms)
    onCleanup(() => clearTimeout(timer))
  }, { immediate: true, flush: 'sync' })
})
</script>

<template>
  <span v-if="visible" class="palm-ui-spinner" role="status" :aria-label="label" :data-variant="variant"
    :data-size="size" :data-tone="tone" :style="{ '--palm-ui-spinner-duration': `${duration}s` }">
    <svg v-if="variant === 'ring' || variant === 'youtube'" viewBox="0 0 40 40" aria-hidden="true">
      <circle v-if="variant === 'ring'" class="palm-ui-spinner__track" cx="20" cy="20" r="16" />
      <circle class="palm-ui-spinner__arc" cx="20" cy="20" r="16" pathLength="100" />
    </svg>
    <template v-else-if="variant === 'dots' || variant === 'bars' || variant === 'spokes'">
      <span v-for="index in variant === 'spokes' ? 8 : 3" :key="index" class="palm-ui-spinner__part"
        :style="{ '--palm-ui-spinner-index': index - 1 }" aria-hidden="true" />
    </template>
    <span v-else class="palm-ui-spinner__part" aria-hidden="true" />
  </span>
</template>
