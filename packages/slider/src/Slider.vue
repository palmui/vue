<script setup lang="ts" generic="Value extends SliderValue = number">
import { computed, useModel } from 'vue'
import ElasticSlider from './slider/ElasticSlider.vue'
import TrackSlider from './slider/TrackSlider.vue'
import type { SliderProps, SliderValue } from './slider/types.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<SliderProps<Value> & {
  modelValue?: Value | undefined
  modelModifiers?: Record<string, true | undefined> | undefined
}>(), { showValueLabel: true })
// Declare the model event once: the explicit contract also lets us forward
// a reentrant proposal which useModel's equality check would suppress.
// Isolate model inference from the BooleanKey mapping of generic props.
const model = useModel<string, Readonly<{ modelValue?: Value | undefined }>, 'modelValue'>(props, 'modelValue')
const emit = defineEmits<{ commit: [value: Value]; 'update:modelValue': [value: Value] }>()
const suppliedValue = computed(() => model.value ?? props.defaultValue)
const elastic = computed(() => props.variant !== 'track' && props.orientation !== 'vertical' && !Array.isArray(suppliedValue.value))

function update(value: SliderValue | undefined) {
  if (value === undefined) return
  // Forward a return to the still-rendered value. The model setter can
  // suppress it while a different proposal is being handled by the parent.
  if (Object.is(value, model.value)) emit('update:modelValue', value as Value)
  else model.value = value as Value
}

function commit(value: SliderValue) {
  emit('commit', value as Value)
}
</script>

<template>
  <ElasticSlider v-if="elastic" v-bind="$attrs" :label="label ?? 'Значение'" :min="min" :max="max" :step="step"
    :disabled="disabled" :readonly="readonly" :name="name" :form="form"
    :model-value="typeof suppliedValue === 'number' ? suppliedValue : 0" @update:model-value="update" @commit="commit" />
  <TrackSlider v-else v-bind="{ ...$attrs, ...props }" :model-value="model"
    @update:model-value="update" @commit="commit" />
</template>
