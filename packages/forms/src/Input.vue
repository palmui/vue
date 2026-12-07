<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from 'vue'
import type { FieldSize } from './types.js'
import { useInputMask } from './input/useInputMask.js'
import { textLimit } from '@palmui/forms/length'
import { useInputAdornments } from './input/useInputAdornments.js'
import type { InputAdornmentContext } from './input/types.js'
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<{
  type?: 'text' | 'email' | 'password' | 'search' | 'url' | 'tel' | undefined
  size?: FieldSize | undefined
  placeholder?: string | undefined
  name?: string | undefined
  form?: string | undefined
  /** Optional IMask pattern: 0 digit, a letter, * character; [] optional parts. */
  mask?: string | undefined
  /** Store and submit the raw value when a mask is supplied. */
  unmask?: boolean | undefined
  /** Maximum displayed UTF-16 length, matching the native maxlength attribute. */
  maxlength?: number | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
}>(), { type: 'text' })
const emit = defineEmits<{ input: [event: Event]; change: [event: Event]; focus: [event: FocusEvent]; blur: [event: FocusEvent] }>()
defineSlots<{ leading?(props: InputAdornmentContext): unknown; trailing?(props: InputAdornmentContext): unknown }>()
const attrs = useAttrs(), input = useTemplateRef<HTMLInputElement>('input'), hidden = useTemplateRef<HTMLInputElement>('hidden')
const leading = useTemplateRef<HTMLElement>('leading'), trailing = useTemplateRef<HTMLElement>('trailing')
const adornments = useInputAdornments(leading, trailing)
const control = useInputMask(props, model, input, hidden, event => emit('input', event))
const rawForm = computed(() => !!props.mask && props.unmask && !!props.name)
function inputAttrs() { return Object.fromEntries(Object.entries(attrs).filter(([key]) => !['value', 'defaultValue', ...(rawForm.value ? ['name'] : [])].includes(key))) }
function focus(options?: FocusOptions) { input.value?.focus(options) }
function slotContext(): InputAdornmentContext {
  return { value: model.value ?? '', disabled: !!props.disabled, readonly: !!props.readonly, invalid: ['true', 'grammar', 'spelling'].includes(String(attrs['aria-invalid'])), focus }
}
function focusAdornment(event: PointerEvent) {
  if (event.defaultPrevented || event.button !== 0 || props.disabled) return
  const interactive = event.target instanceof Element ? event.target.closest('button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]') : null
  if (interactive && (event.currentTarget as HTMLElement).contains(interactive)) return
  event.preventDefault()
  focus({ preventScroll: true })
}
defineExpose({ input, focus, blur: () => input.value?.blur(), select: () => { input.value?.focus(); input.value?.select() } })
</script>

<template>
  <span class="palm-ui-input-shell" :data-adorned="$slots.leading || $slots.trailing ? true : undefined" :style="adornments.style.value" :dir="typeof attrs.dir === 'string' ? attrs.dir : undefined" :lang="typeof attrs.lang === 'string' ? attrs.lang : undefined">
  <span v-if="$slots.leading" ref="leading" class="palm-ui-input-adornment palm-ui-input-adornment--leading" @pointerdown="focusAdornment"><slot name="leading" v-bind="slotContext()" /></span>
  <input v-bind="inputAttrs()" ref="input" v-model="control.binding.value" class="palm-ui-input" :class="props.size && `palm-ui-field-size--${props.size}`" :type="control.enabled.value ? 'text' : props.type" :name="rawForm ? undefined : props.name" :form="props.form" :placeholder="props.placeholder" :disabled="props.disabled" :readonly="props.readonly" :required="props.required" :maxlength="textLimit(props.maxlength)"
    @input="!control.enabled.value && emit('input', $event)" @change="emit('change', $event)" @focus="emit('focus', $event)" @blur="emit('blur', $event)" />
  <span v-if="$slots.trailing" ref="trailing" class="palm-ui-input-adornment palm-ui-input-adornment--trailing" @pointerdown="focusAdornment"><slot name="trailing" v-bind="slotContext()" /></span>
  </span>
  <input v-if="rawForm" ref="hidden" type="hidden" :name="props.name" :form="props.form" :disabled="props.disabled" :value="control.formValue.value" />
</template>
