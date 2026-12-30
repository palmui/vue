<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef } from 'vue'
import PhoneCountrySelect from './phone-input/PhoneCountrySelect.vue'
import { phoneCountries, phoneCountry, phonePlaceholder } from '@palmui/forms/phone'
import { phoneFlag } from './phone-input/flags.js'
import { usePhoneInput } from './phone-input/usePhoneInput.js'
import { usePhoneDivider } from './phone-input/usePhoneDivider.js'
import type { PhoneCountry, PhoneCountryDisplay, PhoneCountryOption, PhoneInputProps, PhoneInputState } from './phone-input/types.js'

defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const country = defineModel<PhoneCountry>('country', { default: 'ES' })
const props = withDefaults(defineProps<PhoneInputProps>(), { variant: 'split', showCallingCode: undefined, countryDisplay: 'code', locale: 'ru', appearance: 'filled', validate: true })
const emit = defineEmits<{ input: [event: Event]; change: [state: PhoneInputState]; focus: [event: FocusEvent]; blur: [event: FocusEvent] }>()
defineSlots<{
  prefix(props: { country: PhoneCountryOption; flag: string | undefined; disabled: boolean; readonly: boolean; focus: () => void }): unknown
  'country-option'(props: { country: PhoneCountryOption }): unknown
  'country-selection'(props: { country: PhoneCountryOption; display: PhoneCountryDisplay }): unknown
}>()
const attrs = useAttrs()
const generatedId = `palm-ui-phone-${useId()}`
const id = computed(() => props.id ?? generatedId)
const input = useTemplateRef<HTMLInputElement>('input')
const hidden = useTemplateRef<HTMLInputElement>('hidden')
const controls = useTemplateRef<HTMLElement>('controls')
const control = usePhoneInput(props, model, country, input, hidden)
const dividerStyle = usePhoneDivider(controls, () => props.variant === 'combined')
function inputAttrs() { return Object.fromEntries(Object.entries(attrs).filter(([key]) => !['class', 'style', 'type', 'value', 'defaultValue', 'inputmode', 'name'].includes(key))) }
function description(prefix: boolean) { return [attrs['aria-describedby'], prefix ? `${id.value}-prefix` : undefined, props.error ? `${id.value}-error` : props.hint ? `${id.value}-hint` : undefined].filter(Boolean).join(' ') || undefined }
const placeholder = computed(() => props.placeholder ?? phonePlaceholder(phoneCountry(country.value), control.international.value))
const prefixCountry = computed(() => phoneCountries(props.locale, [phoneCountry(country.value)], props.countryNames)[0]!)
function invalid(): boolean { return !!props.error || ['true', 'grammar', 'spelling'].includes(String(attrs['aria-invalid'])) }
function focus(): void { input.value?.focus() }
function focusFromFrame(event: MouseEvent): void {
  if (event.target instanceof Element && !event.target.closest('button, a, input, select, textarea, [tabindex], [contenteditable]')) focus()
}
function onInput(event: Event): void { control.onInput(event); emit('input', event) }
defineExpose({ focus, select: () => input.value?.select(), input })
</script>

<template>
  <div class="palm-ui-phone-input" :class="[attrs.class, `palm-ui-field-appearance--${props.appearance}`, props.size && `palm-ui-field-size--${props.size}`]" :style="attrs.style as string"
    :data-disabled="props.disabled || undefined" :data-readonly="props.readonly || undefined" :data-invalid="invalid() ? 'true' : undefined">
    <label v-if="props.label" :for="id" class="palm-ui-field__label">{{ props.label }}<span v-if="props.required" class="palm-ui-field__required" aria-hidden="true"> *</span></label>
    <div ref="controls" class="palm-ui-phone-input__controls" :class="[`palm-ui-phone-input__controls--${props.variant}`, { 'palm-ui-phone-input__controls--framed': props.variant === 'combined' || (props.variant === 'plain' && !!$slots.prefix) }]" :style="dividerStyle" @click="focusFromFrame">
      <span v-if="props.variant === 'plain' && $slots.prefix" :id="`${id}-prefix`" class="palm-ui-phone-input__prefix">
        <slot name="prefix" :country="prefixCountry" :flag="phoneFlag(prefixCountry.code)" :disabled="!!props.disabled" :readonly="!!props.readonly" :focus="focus" />
      </span>
      <PhoneCountrySelect v-if="props.variant !== 'plain'" v-model="country" :display="props.countryDisplay" :countries="props.countries" :locale="props.locale"
        :names="props.countryNames" :label="props.countryLabel" :list-label="props.countryListLabel" :disabled="props.disabled || props.readonly" :error="invalid()" :appearance="props.appearance" :size="props.size">
        <template v-if="$slots['country-option']" #option="scope"><slot name="country-option" v-bind="scope" /></template>
        <template v-if="$slots['country-selection']" #selection="scope"><slot name="country-selection" v-bind="scope" /></template>
      </PhoneCountrySelect>
      <input v-bind="inputAttrs()" :id="id" ref="input" class="palm-ui-input palm-ui-phone-input__number" :value="control.draft.value" type="tel" inputmode="tel"
        :autocomplete="attrs.autocomplete as string ?? (control.international.value ? 'tel' : 'tel-national')" :placeholder="placeholder" :form="props.form"
        :disabled="props.disabled" :readonly="props.readonly" :required="props.required" :aria-invalid="props.error ? 'true' : attrs['aria-invalid'] as 'true' | 'false' | undefined"
        :aria-describedby="description(props.variant === 'plain' && !!$slots.prefix)" @beforeinput="control.onBeforeInput" @input="onInput" @compositionstart="control.composing.value = true" @compositionend="control.onCompositionEnd"
        @focus="emit('focus', $event)" @blur="emit('blur', $event)" @change="emit('change', control.state.value)" />
    </div>
    <input v-if="props.name" ref="hidden" type="hidden" :name="props.name" :value="model" :disabled="props.disabled" :form="props.form" />
    <span v-if="props.error" :id="`${id}-error`" class="palm-ui-field__error" aria-live="polite">{{ props.error }}</span>
    <span v-else-if="props.hint" :id="`${id}-hint`" class="palm-ui-field__hint">{{ props.hint }}</span>
  </div>
</template>
