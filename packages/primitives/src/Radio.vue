<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue'
import { useFormReset, useRadioGroupChange } from '@palmui/vue-core'
import type { RadioProps } from './selection.types.js'

defineOptions({ inheritAttrs: false })
const { label, name, value, form } = defineProps<RadioProps>()
const model = defineModel<string | number | null>()
const input = useTemplateRef<HTMLInputElement>('input')
const initial = model.value
function reconcile() {
  void nextTick(() => {
    if (input.value) input.value.checked = model.value === value
  })
}
function activate() {
  model.value = value
  reconcile()
}
useRadioGroupChange(input, reconcile)
useFormReset(input, () => {
  // A shared model is authoritative. When no option is selected, the
  // initially selected option proposes the reset.
  if (model.value === value || (model.value == null && initial === value)) model.value = initial
  reconcile()
}, () => form, { state: () => [model.value], restore: reconcile })
defineExpose({ input })
</script>

<template>
  <label class="palm-ui-radio">
    <input v-bind="$attrs" ref="input" type="radio" class="palm-ui-radio__input" :name="name" :value="value"
      :form="form" :defaultChecked="initial === value" :checked="model === value" @change="activate" />
    <span class="palm-ui-radio__indicator" aria-hidden="true"><span class="palm-ui-radio__dot" /></span>
    <span v-if="$slots.default || label" class="palm-ui-radio__label"><slot>{{ label }}</slot></span>
  </label>
</template>
