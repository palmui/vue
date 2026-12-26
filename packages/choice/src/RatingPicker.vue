<script setup lang="ts">
import { computed, onMounted, onScopeDispose, useId, useTemplateRef } from 'vue'
import ChoiceChips from './ChoiceChips.vue'
import { mountRatingFocusScroll, ratingOptions, ratingTone as resolveRatingTone } from '@palmui/choice'
import type { ChoiceChipsValue } from './choice-chips.types.js'

const {
  label = 'Оценка',
  disabled = false,
  bordered = false,
  variant = 'compact',
  minLabel = 'Маловероятно',
  maxLabel = 'Очень вероятно',
} = defineProps<{
  label?: string | undefined
  disabled?: boolean | undefined
  bordered?: boolean | undefined
  variant?: 'compact' | 'nps'
  minLabel?: string | undefined
  maxLabel?: string | undefined
}>()
const model = defineModel<number | null>({ default: null })
const root = useTemplateRef<HTMLDivElement>('root')
let stopFocusScroll: (() => void) | undefined
onMounted(() => {
  const options = root.value?.querySelector<HTMLElement>('.palm-ui-rating-picker__options')
  if (options) stopFocusScroll = mountRatingFocusScroll(options)
})
onScopeDispose(() => stopFocusScroll?.())
const labelId = useId()
const endpointsId = `${labelId}-endpoints`
const nps = computed(() => variant === 'nps')
const showEndpoints = computed(() => nps.value && !!(minLabel || maxLabel))
const options = computed(() => ratingOptions(variant))
const ratingTone = computed(() => resolveRatingTone(options.value.some(option => option.value === model.value) ? model.value : null))

function select(value: ChoiceChipsValue) {
  if (typeof value === 'number') model.value = value
}
</script>

<template>
  <div ref="root" class="palm-ui-rating-picker" :data-scale="variant">
    <span :id="labelId" class="palm-ui-rating-picker__label">{{ label }}</span>
    <ChoiceChips
      class="palm-ui-rating-picker__options"
      :data-bordered="bordered || undefined"
      :data-rating-tone="ratingTone"
      mode="single"
      :options="options"
      :label="label"
      :aria-labelledby="labelId"
      :aria-describedby="showEndpoints ? endpointsId : undefined"
      :model-value="model"
      :disabled="disabled"
      :animate="false"
      @update:model-value="select"
    />
    <div v-if="showEndpoints" :id="endpointsId" class="palm-ui-rating-picker__endpoints">
      <span>{{ minLabel }}</span>
      <span>{{ maxLabel }}</span>
    </div>
  </div>
</template>
