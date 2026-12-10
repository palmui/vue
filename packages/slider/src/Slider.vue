<script setup lang="ts" generic="Value extends SliderValue = number">
import { computed, nextTick, onScopeDispose } from 'vue'
import ElasticSlider from './slider/ElasticSlider.vue'
import TrackSlider from './slider/TrackSlider.vue'
import type { SliderProps, SliderValue } from './slider/types.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<SliderProps<Value>>(), { showValueLabel: true })
const model = defineModel<Value>()
const emit = defineEmits<{ commit: [value: Value] }>()
const suppliedValue = computed(() => model.value ?? props.defaultValue)
const elastic = computed(() => props.variant !== 'track' && props.orientation !== 'vertical' && !Array.isArray(suppliedValue.value))

function update(value: SliderValue | undefined) {
  if (value !== undefined) model.value = value as Value
}

let disposed = false
onScopeDispose(() => { disposed = true })

function commit(value: SliderValue) {
  // A controlled parent can replace or reject an update in the same turn.
  // Wait for that authoritative model to reach this component before
  // announcing an accepted commit, for both slider presentations.
  const committed = Array.isArray(value) ? [...value] : value
  const presentation = elastic.value
  void nextTick(() => {
    if (disposed || props.disabled || props.readonly || elastic.value !== presentation) return
    const current = suppliedValue.value
    const accepted = Array.isArray(committed)
      ? Array.isArray(current) && current.length === committed.length &&
        committed.every((item, index) => Object.is(item, current[index]))
      : Object.is(current, committed)
    if (accepted) emit('commit', committed as Value)
  })
}
</script>

<template>
  <ElasticSlider v-if="elastic" v-bind="$attrs" :label="label ?? 'Значение'" :min="min" :max="max" :step="step"
    :disabled="disabled" :readonly="readonly" :name="name" :form="form"
    :model-value="typeof suppliedValue === 'number' ? suppliedValue : 0" @update:model-value="update" @commit="commit" />
  <TrackSlider v-else v-bind="{ ...$attrs, ...props }" :model-value="model"
    @update:model-value="update" @commit="commit" />
</template>
