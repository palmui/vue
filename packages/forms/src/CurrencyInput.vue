<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef, type StyleValue } from 'vue'
import { useCurrencyInput } from './currency-input/useCurrencyInput.js'
import type { CurrencyInputProps } from './currency-input/types.js'
import InputSteppers from './steppers/InputSteppers.vue'
defineOptions({ inheritAttrs: false })
const model = defineModel<number | null>({ default: null })
const props = withDefaults(defineProps<CurrencyInputProps>(), { currency: 'RUB', locale: 'ru-RU', currencyDisplay: 'narrowSymbol', currencyPosition: 'auto', useGrouping: true, allowNegative: true, appearance: 'filled', steppers: 'none', holdToRepeat: true, decrementLabel: 'Уменьшить сумму', incrementLabel: 'Увеличить сумму' })
const emit = defineEmits<{ input: [event: Event]; change: [event: Event]; focus: [event: FocusEvent]; blur: [event: FocusEvent]; keydown: [event: KeyboardEvent] }>()
defineSlots<{ currency(props: { currency: string; symbol: string; position: 'start' | 'end'; disabled: boolean; readonly: boolean; focus: () => void }): unknown; decrement?(): unknown; increment?(): unknown }>()
const attrs = useAttrs(), generatedId = `palm-ui-currency-${useId()}`
const id = computed(() => props.id ?? generatedId)
const input = useTemplateRef<HTMLInputElement>('input'), hidden = useTemplateRef<HTMLInputElement>('hidden')
const control = useCurrencyInput(props, model, input, hidden)
const stepBounds = computed(() => props.steppers !== 'none' && !control.stepBounds.value.invalid ? control.stepBounds.value : undefined)
const position = computed(() => props.currencyPosition === 'auto' ? control.format.value.position : props.currencyPosition)
const managed = new Set(['class', 'style', 'dir', 'lang', 'type', 'value', 'defaultValue', 'name', 'maxlength', 'inputmode'])
function inputAttrs() { return Object.fromEntries(Object.entries(attrs).filter(([key]) => !managed.has(key))) }
function invalid() { return props.invalid || props.error ? 'true' : attrs['aria-invalid'] as 'true' | 'false' | 'grammar' | 'spelling' | undefined }
function description() { return [attrs['aria-describedby'], `${id.value}-currency`, props.error ? `${id.value}-error` : props.hint ? `${id.value}-hint` : undefined].filter(value => typeof value === 'string' && value).join(' ') }
function focus(options?: FocusOptions): void { input.value?.focus(options) }
function frameClick(event: MouseEvent): void { if (event.target instanceof Element && !event.target.closest('button, a, input, select, textarea, [tabindex], [contenteditable]')) focus() }
function keydown(event: KeyboardEvent): void { emit('keydown', event); if (props.steppers !== 'none') control.onStepKeydown(event); if (!event.defaultPrevented && !event.isComposing && event.key === 'Enter') control.commit() }
defineExpose({ get input() { return input.value }, focus, blur: () => input.value?.blur(), select: () => { input.value?.focus(); input.value?.select() }, stepUp: () => control.move(1), stepDown: () => control.move(-1) })
</script>
<template>
  <div class="palm-ui-currency-input" :class="[attrs.class, props.ui?.root, `palm-ui-field-appearance--${props.appearance}`, props.size && `palm-ui-field-size--${props.size}`]" :style="attrs.style as StyleValue" :dir="attrs.dir as string" :lang="attrs.lang as string" :data-disabled="control.unavailable.value || undefined" :data-readonly="props.readonly || undefined">
    <label v-if="props.label" :for="id" class="palm-ui-field__label">{{ props.label }}<span v-if="props.required" class="palm-ui-field__required" aria-hidden="true"> *</span></label>
    <div class="palm-ui-input-group palm-ui-currency-input__control" :class="props.ui?.control" :data-currency-position="position" :data-steppers="props.steppers" @click="frameClick">
      <InputSteppers :variant="props.steppers" :decrease-disabled="props.steppers === 'none' || control.decreaseDisabled.value" :increase-disabled="props.steppers === 'none' || control.increaseDisabled.value" :hold-to-repeat="props.holdToRepeat" :decrement-label="props.decrementLabel" :increment-label="props.incrementLabel" :decrement-class="props.ui?.decrement" :increment-class="props.ui?.increment" @decrement="control.move(-1)" @increment="control.move(1)">
      <span class="palm-ui-currency-input__symbol" :class="props.ui?.currency" :aria-hidden="!$slots.currency || undefined"><slot name="currency" :currency="control.format.value.currency" :symbol="control.format.value.symbol" :position="position" :disabled="control.unavailable.value" :readonly="!!props.readonly" :focus="focus">{{ control.format.value.symbol }}</slot></span>
      <input v-bind="inputAttrs()" :id="id" ref="input" class="palm-ui-input palm-ui-currency-input__text" :class="props.ui?.input" type="text" dir="ltr" :role="props.steppers !== 'none' ? 'spinbutton' : undefined" :aria-valuenow="props.steppers !== 'none' ? model ?? undefined : undefined" :aria-valuemin="stepBounds?.min" :aria-valuemax="stepBounds?.max" :inputmode="control.format.value.precision ? 'decimal' : 'numeric'" :value="control.draft.value" :placeholder="props.placeholder" :disabled="control.unavailable.value" :readonly="props.readonly" :required="props.required" :form="props.form" :maxlength="128" :spellcheck="false" autocapitalize="off" :aria-invalid="invalid()" :aria-describedby="description()"
        @beforeinput="control.beforeInput" @input="control.onInput($event); emit('input', $event)" @focus="control.onFocus(); emit('focus', $event)" @blur="control.onBlur(); emit('blur', $event)" @change="control.commit(); emit('change', $event)" @keydown="keydown" @compositionstart="control.onCompositionStart" @compositionend="control.onCompositionEnd" />
        <template v-if="$slots.decrement" #decrement><slot name="decrement" /></template><template v-if="$slots.increment" #increment><slot name="increment" /></template>
      </InputSteppers>
    </div>
    <span :id="`${id}-currency`" class="palm-ui-currency-input__sr-only">{{ props.currencyLabel ?? 'Валюта' }}: {{ control.format.value.currency }}.</span>
    <input v-if="props.name" ref="hidden" type="hidden" :name="props.name" :value="control.formValue.value" :disabled="control.unavailable.value" :form="props.form" />
    <span v-if="props.error" :id="`${id}-error`" class="palm-ui-field__error" aria-live="polite">{{ props.error }}</span><span v-else-if="props.hint" :id="`${id}-hint`" class="palm-ui-field__hint">{{ props.hint }}</span>
  </div>
</template>
