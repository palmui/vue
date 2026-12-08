<script setup lang="ts">
import { nextTick, useAttrs, useTemplateRef } from 'vue'
import { useFormReset } from '@palmui/vue-core'
import type { SwitchProps } from './selection.types.js'
defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
function inputAttrs() { const { class: _class, style: _style, ...rest } = attrs; return rest }
const model = defineModel<boolean>({ default: false })
const { label, disabled = false, name, form } = defineProps<SwitchProps>()
const input = useTemplateRef<HTMLInputElement>('input')
const initial = model.value
function reconcile() { void nextTick(() => { if (input.value) input.value.checked = model.value }) }
useFormReset(input, () => {
  model.value = initial
  reconcile()
}, () => form, { state: () => [model.value], restore: reconcile })
defineExpose({ input })
</script>

<template>
  <label class="palm-ui-switch" :class="attrs.class" :style="attrs.style as import('vue').StyleValue">
    <input v-bind="inputAttrs()" ref="input" v-model="model" type="checkbox" role="switch" class="palm-ui-switch__input" :disabled="disabled" :name="name" :form="form" :defaultChecked="initial" @change="reconcile" />
    <span>{{ label }}</span>
  </label>
</template>
