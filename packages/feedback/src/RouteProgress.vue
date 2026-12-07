<script setup lang="ts">
import { computed, onMounted, onScopeDispose, watch } from 'vue'
import { createRouteProgressController } from '@palmui/feedback'
import { useStoreSnapshot } from '@palmui/vue-core'
import { Progress } from '@palmui/vue-primitives'
import type { FeedbackTone } from './feedback.types.js'

const active = defineModel<boolean>('active', { default: false })
const { value, delay = 150, finishDelay = 220, label = 'Загрузка страницы', tone = 'accent', position = 'fixed' } = defineProps<{
  value?: number
  delay?: number
  finishDelay?: number
  label?: string
  tone?: FeedbackTone
  position?: 'fixed' | 'inline'
}>()
const controller = createRouteProgressController({ active: active.value, value, delay, finishDelay })
const snapshot = useStoreSnapshot(controller)
const shown = computed(() => snapshot.value.shown)
const current = computed(() => snapshot.value.value)
watch([active, () => value, () => delay, () => finishDelay], ([loading, value, delay, finishDelay]) => {
  controller.configure({ active: loading, value, delay, finishDelay })
}, { flush: 'sync' })
onMounted(controller.connect)
onScopeDispose(controller.destroy)
defineExpose({ start: () => { active.value = true }, finish: () => { active.value = false } })
</script>

<template>
  <div class="palm-ui-route-progress" :data-position="position">
    <Progress v-if="shown" :value="current" :label="label" :tone="tone" size="sm" />
  </div>
</template>
