<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef } from 'vue'
import { useOtpInput } from './otp-input/useOtpInput.js'
import type { OtpInputProps } from './otp-input/types.js'
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<OtpInputProps>(), { length: 6, type: 'numbers', status: 'idle', size: 'md', appearance: 'filled', slotLabel: 'Символ {index} из {length}' })
const emit = defineEmits<{ complete: [code: string]; input: [event: Event]; focus: [event: FocusEvent]; blur: [event: FocusEvent] }>()
const attrs = useAttrs(), generatedId = `palm-ui-otp-${useId()}`
const id = computed(() => props.id ?? generatedId)
const inputs = useTemplateRef<HTMLInputElement[]>('inputs'), hidden = useTemplateRef<HTMLInputElement>('hidden')
const control = useOtpInput(props, model, inputs, hidden, code => emit('complete', code))
const status = computed(() => props.error || props.status === 'error' ? 'error' : props.status)
const description = computed(() => [attrs['aria-describedby'], props.error ? `${id.value}-error` : props.hint ? `${id.value}-hint` : undefined].filter(Boolean).join(' ') || undefined)
const caretStyle = computed(() => ({ left: `calc(${(control.active.value + .5) / control.length.value * 100}% + ${(control.active.value + .5) / control.length.value - .5} * var(--palm-otp-gap))` }))
function slotLabel(index: number) { return `${props.label ?? attrs['aria-label'] ?? 'Код подтверждения'}: ${props.slotLabel.replaceAll('{index}', String(index + 1)).replaceAll('{length}', String(control.length.value))}` }
function rootAttrs() { return Object.fromEntries(Object.entries(attrs).filter(([key]) => !['class', 'style', 'aria-describedby'].includes(key))) }
function onFocus(event: FocusEvent, index: number) { control.activate(index); control.focused.value = true; (event.target as HTMLInputElement).select(); emit('focus', event) }
function onBlur(event: FocusEvent) { control.focused.value = false; emit('blur', event) }
defineExpose({ focus: control.focus, blur: () => inputs.value?.forEach(input => input.blur()), inputs })
</script>
<template>
  <div v-bind="rootAttrs()" class="palm-ui-otp-input" role="group" :aria-labelledby="props.label ? `${id}-label` : undefined" :class="[attrs.class, `palm-ui-field-appearance--${props.appearance}`, `palm-ui-otp-input--${props.size}`]" :style="attrs.style as string" :data-status="status" :data-disabled="props.disabled || undefined" :data-readonly="props.readonly || undefined">
    <label v-if="props.label" :id="`${id}-label`" :for="`${id}-0`" class="palm-ui-field__label">{{ props.label }}<span v-if="props.required" class="palm-ui-field__required" aria-hidden="true"> *</span></label>
    <div class="palm-ui-otp-input__row" :style="{ '--palm-otp-length': control.length.value }" dir="ltr">
      <div v-for="(char, index) in control.slots.value" :key="index" class="palm-ui-otp-input__slot" :data-active="control.focused.value && control.active.value === index || undefined" :style="{ '--palm-otp-index': index }">
        <input :id="`${id}-${index}`" ref="inputs" class="palm-ui-otp-input__native" :data-index="index" :value="char" :type="props.mask ? 'password' : 'text'" :inputmode="props.type === 'numbers' ? 'numeric' : 'text'" :autocomplete="index === 0 ? 'one-time-code' : 'off'" autocapitalize="off" :spellcheck="false" :disabled="props.disabled" :readonly="props.readonly" :form="props.form"
          :tabindex="control.active.value === index ? 0 : -1" :aria-label="slotLabel(index)" :aria-invalid="status === 'error' ? 'true' : undefined" :aria-describedby="description" :aria-required="props.required || undefined"
          @input="control.onInput($event, index); emit('input', $event)" @paste="control.paste($event, index)" @keydown="control.keydown($event, index)" @focus="onFocus($event, index)" @blur="onBlur" @click="control.activate(index); ($event.target as HTMLInputElement).select()"
          @compositionstart="control.compositionStart(index)" @compositionend="control.compositionEnd($event, index)" />
        <Transition name="palm-ui-otp-digit"><span v-if="char" :key="props.mask ? 'masked' : char" class="palm-ui-otp-input__digit" aria-hidden="true">{{ props.mask ? '•' : char }}</span></Transition>
        <svg v-if="status !== 'idle'" :key="status" class="palm-ui-otp-input__ring" aria-hidden="true"><rect pathLength="1" /></svg>
      </div>
      <span v-show="control.focused.value && !props.disabled && !props.readonly" class="palm-ui-otp-input__caret" :class="{ 'palm-ui-otp-input__caret--filled': control.slots.value[control.active.value] }" :style="caretStyle" aria-hidden="true"></span>
    </div>
    <input v-if="props.name" ref="hidden" type="hidden" :name="props.name" :form="props.form" :disabled="props.disabled" :value="control.value.value" />
    <span v-if="props.error" :id="`${id}-error`" class="palm-ui-field__error" aria-live="polite">{{ props.error }}</span>
    <span v-else-if="props.hint" :id="`${id}-hint`" class="palm-ui-field__hint">{{ props.hint }}</span>
    <span class="palm-ui-otp-input__sr-only" role="status" aria-live="polite">{{ status === 'success' ? props.successLabel ?? 'Код принят.' : status === 'error' && !props.error ? props.errorLabel ?? 'Проверьте код подтверждения.' : '' }}</span>
  </div>
</template>
