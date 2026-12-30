<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef } from 'vue'
import { IconMail } from '@tabler/icons-vue'
import { Select } from '@palmui/vue-select'
import { SelectOption } from '@palmui/vue-select'
import { useEmailInput } from './email-input/useEmailInput.js'
import { useEmailSuggestions } from './email-input/useEmailSuggestions.js'
import { useControlDivider } from './useControlDivider.js'
import type { EmailInputProps, EmailInputState } from './email-input/types.js'

defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<EmailInputProps>(), { variant: 'plain', domains: () => [], suggestDomains: true, localPartAlign: 'start', domainLabel: 'Домен email', showIcon: true, appearance: 'filled' })
const emit = defineEmits<{ input: [event: Event]; change: [state: EmailInputState]; focus: [event: FocusEvent]; blur: [event: FocusEvent] }>()
defineSlots<{
  prefix(props: { value: string; domain: string; disabled: boolean; readonly: boolean; focus: () => void }): unknown
  'domain-option'(props: { domain: string; address: string; selected: boolean }): unknown
  'domain-selection'(props: { domain: string }): unknown
}>()
const attrs = useAttrs()
const generatedId = `palm-ui-email-${useId()}`
const id = computed(() => props.id ?? generatedId)
const input = useTemplateRef<HTMLInputElement>('input')
const hidden = useTemplateRef<HTMLInputElement>('hidden')
const domain = useTemplateRef<HTMLElement>('domain')
const entry = useTemplateRef<HTMLElement>('entry')
const popup = useTemplateRef<HTMLElement>('popup')
const control = useEmailInput(props, model, input, hidden)
const domainDescription = computed(() => (props.domainDescription ?? 'Часть адреса до @. Домен: {domain}.')
  .replaceAll('{domain}', () => control.selectedDomain.value || props.emptyDomainLabel || 'не выбран'))
const suggestions = useEmailSuggestions(props, control.draft, control.presets, control.composing, entry, popup, control.completeDomain)
const dividerStyle = useControlDivider(domain, () => props.variant === 'combined', 'start')
function inputAttrs() { return Object.fromEntries(Object.entries(attrs).filter(([key]) => !['class', 'style', 'type', 'value', 'defaultValue', 'inputmode', 'multiple', 'name'].includes(key))) }
function invalid(): boolean { return !!props.error || ['true', 'grammar', 'spelling'].includes(String(attrs['aria-invalid'])) }
function description() { return [attrs['aria-describedby'], props.error ? `${id.value}-error` : props.hint ? `${id.value}-hint` : undefined, control.composed.value ? `${id.value}-domain-description` : undefined].filter(Boolean).join(' ') || undefined }
function focus(): void { input.value?.focus() }
function focusFromFrame(event: MouseEvent): void { if (event.target instanceof Element && !event.target.closest('button, a, input, select, textarea, [tabindex], [contenteditable]')) focus() }
function onInput(event: Event): void { control.onInput(event); emit('input', event) }
function onDomain(value: unknown): void { control.selectDomain(value); emit('change', control.state.value) }
function chooseSuggestion(index: number): void { if (suggestions.choose(index)) emit('change', control.state.value) }
function onKeydown(event: KeyboardEvent): void { if (suggestions.onKeydown(event)) emit('change', control.state.value) }
function onFocus(event: FocusEvent): void { suggestions.onFocus(); emit('focus', event) }
function onBlur(event: FocusEvent): void { suggestions.onBlur(); emit('blur', event) }
defineExpose({ focus, select: () => input.value?.select(), input })
</script>

<template>
  <div class="palm-ui-email-input" :class="[attrs.class, `palm-ui-field-appearance--${props.appearance}`, props.size && `palm-ui-field-size--${props.size}`]" :style="attrs.style as string"
    :data-disabled="props.disabled || undefined" :data-readonly="props.readonly || undefined" :data-invalid="invalid() ? 'true' : undefined" :data-local-part-align="control.composed.value ? props.localPartAlign : undefined">
    <label v-if="props.label" :for="id" class="palm-ui-field__label">{{ props.label }}<span v-if="props.required" class="palm-ui-field__required" aria-hidden="true"> *</span></label>
    <div class="palm-ui-email-input__controls" :class="`palm-ui-email-input__controls--${props.variant}`" @click="focusFromFrame">
      <div ref="entry" class="palm-ui-email-input__entry">
        <span v-if="props.showIcon || $slots.prefix" class="palm-ui-email-input__prefix">
          <slot name="prefix" :value="model" :domain="control.selectedDomain.value" :disabled="!!props.disabled" :readonly="!!props.readonly" :focus="focus"><IconMail :size="16" aria-hidden="true" /></slot>
        </span>
        <input v-bind="inputAttrs()" :id="id" ref="input" class="palm-ui-input palm-ui-email-input__text" :value="control.draft.value" :type="control.composed.value || suggestions.enabled.value ? 'text' : 'email'" inputmode="email"
          :role="suggestions.enabled.value ? 'combobox' : undefined" :aria-autocomplete="suggestions.enabled.value ? 'list' : undefined"
          :aria-expanded="suggestions.enabled.value ? suggestions.open.value : undefined" :aria-controls="suggestions.open.value ? `${id}-suggestions` : undefined"
          :aria-activedescendant="suggestions.open.value ? `${id}-suggestion-${suggestions.highlighted.value}` : undefined"
          :autocomplete="attrs.autocomplete as string ?? 'email'" autocapitalize="none" :spellcheck="false" :form="props.form"
          :placeholder="props.placeholder ?? (control.composed.value ? 'name' : 'name@example.com')" :disabled="props.disabled" :readonly="props.readonly" :required="props.required"
          :aria-invalid="invalid() ? 'true' : undefined" :aria-describedby="description()" @input="onInput" @compositionstart="control.composing.value = true" @compositionend="control.onCompositionEnd"
          @focus="onFocus" @blur="onBlur" @keydown="onKeydown" @change="emit('change', control.state.value)" />
      </div>
      <div v-if="control.composed.value" ref="domain" class="palm-ui-email-input__domain" :style="dividerStyle">
        <Select variant="typeahead" :model-value="control.selectedDomain.value || null" :options="control.options.value" :nullable="false" :clearable="false" :toggle-select="false"
          :appearance="props.appearance" :size="props.size" :disabled="props.disabled || props.readonly || !control.options.value.length" :error="invalid()" :aria-label="props.domainLabel" :aria-describedby="description()" :list-aria-label="props.domainListLabel" :placeholder="props.domainPlaceholder ?? 'Домен'" @update:model-value="onDomain">
          <template #selection><slot name="domain-selection" :domain="control.selectedDomain.value">@{{ control.selectedDomain.value }}</slot></template>
          <template #option="{ option, isSelected }"><slot name="domain-option" :domain="String(option.raw.value)" :address="`${control.state.value.localPart}@${option.raw.value}`" :selected="isSelected">@{{ option.raw.label }}</slot></template>
        </Select>
      </div>
    </div>
    <div v-if="suggestions.open.value" class="palm-ui-selectbox palm-ui-email-input__suggestions-host" :class="`palm-ui-field-appearance--${props.appearance}`" data-variant="typeahead">
      <div ref="popup" popover="manual" class="palm-ui-selectbox-dropdown palm-ui-typeahead-select-content palm-ui-email-input__suggestions" :style="suggestions.style.value" :data-placement="suggestions.placement.value">
        <ul :id="`${id}-suggestions`" class="dropdown-options" role="listbox" :aria-label="props.domainLabel">
          <SelectOption v-for="(item, index) in suggestions.candidates.value" :id="`${id}-suggestion-${index}`" :key="item.domain" :label="item.address"
            :is-highlighted="index === suggestions.highlighted.value" :aria-selected="index === suggestions.highlighted.value" tabindex="-1"
            @mouseenter="suggestions.highlighted.value = index" @select="chooseSuggestion(index)">
            <slot name="domain-option" :domain="item.domain" :address="item.address" :selected="false"><span class="option-label">{{ item.address }}</span></slot>
          </SelectOption>
        </ul>
      </div>
    </div>
    <span v-if="control.composed.value" :id="`${id}-domain-description`" class="palm-ui-email-input__sr-only">{{ domainDescription }}</span>
    <input v-if="props.name" ref="hidden" type="hidden" :name="props.name" :value="model" :disabled="props.disabled" :form="props.form" />
    <span v-if="props.error" :id="`${id}-error`" class="palm-ui-field__error" aria-live="polite">{{ props.error }}</span>
    <span v-else-if="props.hint" :id="`${id}-hint`" class="palm-ui-field__hint">{{ props.hint }}</span>
  </div>
</template>
