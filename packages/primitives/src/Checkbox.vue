<script setup lang="ts">
import { nextTick, onScopeDispose, useTemplateRef } from 'vue'
import { useFormReset } from '@palmui/vue-core'
import type { CheckboxProps } from './selection.types.js'

defineOptions({ inheritAttrs: false })
const { label, form, variant = 'outline', indeterminate = false } = defineProps<CheckboxProps>()
const model = defineModel<boolean>({ default: false })
const checkbox = useTemplateRef<HTMLInputElement>('checkbox')
const box = useTemplateRef<HTMLElement>('box')
const initial = model.value
let bounce: Animation | undefined

function reconcile() {
  void nextTick(() => {
    if (checkbox.value) {
      checkbox.value.checked = model.value
      checkbox.value.indeterminate = indeterminate
    }
  })
}

function activate() {
  reconcile()
  bounce?.cancel()
  if (variant === 'bounce') return
  const target = box.value
  const view = target?.ownerDocument.defaultView
  if (!target || !view || typeof target.animate !== 'function' || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const style = view.getComputedStyle(target)
  const time = style.getPropertyValue('--palm-motion-duration-normal').trim()
  const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
  if (!Number.isFinite(duration) || duration <= 0) return

  const easing = style.getPropertyValue('--palm-motion-easing-standard').trim() || 'ease-out'
  bounce = target.animate([
    { scale: '.88', easing },
    { scale: '1.1', offset: .55, easing },
    { scale: '1' },
  ], { duration })
  bounce.id = 'palm-ui-checkbox-bounce'
}

onScopeDispose(() => bounce?.cancel())
useFormReset(checkbox, () => {
  model.value = initial
  reconcile()
}, () => form, { state: () => [model.value, indeterminate], restore: reconcile })

defineExpose({ checkbox })
</script>

<template>
  <label class="palm-ui-checkbox" :data-variant="variant">
    <span ref="box" class="palm-ui-checkbox__box">
      <input v-bind="$attrs" ref="checkbox" v-model="model" type="checkbox" class="palm-ui-checkbox__input"
        :form="form" :defaultChecked="initial" :indeterminate.prop="indeterminate" @change="activate" />
      <svg v-if="indeterminate" viewBox="0 0 21 21" class="palm-ui-checkbox__mark palm-ui-checkbox__mixed" aria-hidden="true" focusable="false">
        <path d="M6 10.5h9" />
      </svg>
      <svg v-else-if="variant === 'bounce'" viewBox="0 0 21 21" class="palm-ui-checkbox__mark palm-ui-checkbox__tick" aria-hidden="true" focusable="false">
        <path d="m5.5 10.5 3.4 3.4 6.6-6.8" />
      </svg>
      <!-- Outline animation adapted from Shelamkoff/blog CheckBox.vue (MIT). -->
      <svg v-else viewBox="0 0 21 21" class="palm-ui-checkbox__mark" aria-hidden="true" focusable="false">
        <path d="M5,10.75 L8.5,14.25 L19.4,2.3 C18.8333333,1.43333333 18.0333333,1 17,1 L4,1 C2.35,1 1,2.35 1,4 L1,17 C1,18.65 2.35,20 4,20 L17,20 C18.65,20 20,18.65 20,17 L20,7.99769186" />
      </svg>
      <span v-if="variant === 'bounce'" class="palm-ui-checkbox__cover" aria-hidden="true" />
    </span>
    <span v-if="$slots.default || label" class="palm-ui-checkbox__label"><slot>{{ label }}</slot></span>
  </label>
</template>
