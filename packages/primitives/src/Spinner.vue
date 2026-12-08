<script setup lang="ts">
import { computed, onMounted, onScopeDispose, watch } from 'vue'
import { createSpinnerController, spinnerDuration } from '@palmui/feedback'
import { useStoreSnapshot } from '@palmui/vue-core'
import type { SpinnerProps } from './types.js'

const { active = true, variant = 'ring', size = 'md', tone = 'current', delay = 0, label = 'Загрузка', speed = 1 } = defineProps<SpinnerProps>()
const controller = createSpinnerController({ active, delay })
const snapshot = useStoreSnapshot(controller)
const visible = computed(() => snapshot.value.visible)
const duration = computed(() => spinnerDuration(speed))
watch([() => active, () => delay], ([running, wait]) => controller.configure({ active: running, delay: wait }), { flush: 'sync' })
onMounted(controller.connect)
onScopeDispose(controller.destroy)
</script>

<template>
  <span v-if="visible" class="palm-ui-spinner" role="status" :aria-label="label" :data-variant="variant"
    :data-size="size" :data-tone="tone" :style="{ '--palm-ui-spinner-duration': `${duration}s` }">
    <svg v-if="variant === 'ring' || variant === 'sweeping-arc'" viewBox="0 0 40 40" aria-hidden="true">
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
