<script setup lang="ts">
import { computed, useId } from 'vue'
import type { Appearance, FieldSize, FieldVariant, UnderlineOrigin, FieldCounterMode } from './types.js'
import { textLimit } from '@palmui/forms/length'
import FieldCounter from './input/FieldCounter.vue'
const { controlId, label, labelId, hint, error, required = false, appearance = 'filled', size, variant = 'standard', underlineOrigin = 'center', value = '', maxlength, counter = false, limitMessage } = defineProps<{
  controlId?: string | undefined
  label: string
  labelId?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  required?: boolean | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  variant?: FieldVariant | undefined
  underlineOrigin?: UnderlineOrigin | undefined
  /** Current displayed value; only read for the optional counter. */
  value?: string | undefined
  maxlength?: number | undefined
  counter?: FieldCounterMode | undefined
  /** Live announcement when the limit is reached. The {limit} token is replaced with the maximum length. */
  limitMessage?: string | undefined
}>()
const generatedId = `field-${useId()}`
const id = computed(() => controlId ?? generatedId)
const limit = computed(() => textLimit(maxlength))
const hasUnderline = computed(() => variant !== 'standard')
const showCounter = computed(() => counter !== false && limit.value !== undefined)
const describedBy = computed(() => [error ? `${id.value}-error` : hint ? `${id.value}-hint` : '', showCounter.value ? `${id.value}-counter` : ''].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div class="palm-ui-field" :class="[`palm-ui-field-appearance--${appearance}`, `palm-ui-field--${variant}`, size && `palm-ui-field-size--${size}`]" :data-invalid="error ? 'true' : undefined">
    <label :id="labelId" class="palm-ui-field__label" :for="id">{{ label }}<span v-if="required" class="palm-ui-field__required" aria-hidden="true"> *</span></label>
    <div :class="hasUnderline ? 'palm-ui-field__control' : undefined" :style="hasUnderline ? undefined : { display: 'contents' }">
      <slot :id="id" :described-by="describedBy" :invalid="!!error" :maxlength="limit" />
      <span v-if="hasUnderline" class="palm-ui-field__underline" :data-origin="underlineOrigin" aria-hidden="true"></span>
    </div>
    <div v-if="error || hint || showCounter" class="palm-ui-field__footer">
      <span v-if="error" :id="`${id}-error`" class="palm-ui-field__error" aria-live="polite">{{ error }}</span>
      <span v-else-if="hint" :id="`${id}-hint`" class="palm-ui-field__hint">{{ hint }}</span>
      <FieldCounter v-if="showCounter && counter !== false && limit !== undefined" :id="`${id}-counter`" :count="value.length" :limit="limit" :mode="counter" :limit-message="limitMessage" />
    </div>
  </div>
</template>

