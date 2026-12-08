<script setup lang="ts">
import { computed, nextTick, shallowRef, useAttrs, useTemplateRef, watch, watchEffect } from 'vue'
import InputSteppers from './steppers/InputSteppers.vue'
import { clampNumber, finiteNumber, parseNumber, stepNumber } from '@palmui/forms/number'
import type { NumberInputProps } from './number-input.types.js'
import { useFormReset } from '@palmui/vue-core'

defineOptions({ inheritAttrs: false })
const model = defineModel<number | null>()
const props = withDefaults(defineProps<NumberInputProps>(), {
  step: 1, wheel: false, wheelLoop: false, controls: true, inputmode: 'decimal',
  steppers: 'end', stepperAppearance: 'auto', holdToRepeat: true,
  decrementLabel: 'Уменьшить значение', incrementLabel: 'Увеличить значение',
})
const emit = defineEmits<{
  input: [event: Event]
  change: [event: Event]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
  keydown: [event: KeyboardEvent]
  wheel: [event: WheelEvent]
}>()
defineSlots<{ decrement?: () => unknown; increment?: () => unknown }>()
const attrs = useAttrs()
const managedAttrs = new Set(['class', 'style', 'dir', 'lang', 'type', 'value', 'defaultValue', 'role', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax'])
const input = useTemplateRef<HTMLInputElement>('input')
const initial = model.value
const draft = shallowRef('')
const composing = shallowRef(false)
const minimum = computed(() => finiteNumber(props.min) ?? undefined)
const maximum = computed(() => finiteNumber(props.max) ?? undefined)
const increment = computed(() => Number.isFinite(props.step) && props.step > 0 ? props.step : 1)
const invalidRange = computed(() => minimum.value !== undefined && maximum.value !== undefined && minimum.value > maximum.value)
const unavailable = computed(() => props.disabled || invalidRange.value)
const blocked = computed(() => unavailable.value || props.readonly || composing.value)
const stepperStyle = computed(() => props.controls ? props.steppers : 'none')
let revision = 0

watch(model, value => {
  const number = finiteNumber(value)
  if (parseNumber(draft.value) !== number) writeDisplay(number)
}, { immediate: true })

watch([unavailable, () => props.readonly], ([unavailable, readonly]) => {
  if (unavailable || readonly) {
    composing.value = false
    writeDisplay(finiteNumber(model.value))
  }
}, { flush: 'sync' })

const numericValidation = computed(() => {
  if (unavailable.value || props.readonly) return ''
  const number = parseNumber(draft.value)
  if (number === undefined) return 'Введите корректное число.'
  if (number === null) return props.required ? 'Введите число.' : ''
  if (minimum.value !== undefined && number < minimum.value) return `Минимальное значение: ${minimum.value}.`
  if (maximum.value !== undefined && number > maximum.value) return `Максимальное значение: ${maximum.value}.`
  return ''
})
// Constraint validity must be current even inside a consumer's input handler.
watchEffect(() => { input.value?.setCustomValidity(numericValidation.value) }, { flush: 'sync' })

// The text buffer retains incomplete numbers and trailing decimal separators.
// Only complete finite numbers (or an empty null) cross the model boundary.
function readDraft(value: string) {
  draft.value = value
  const number = parseNumber(value)
  if (number !== undefined) publish(number)
}
function writeDisplay(value: number | null) {
  draft.value = value === null ? '' : String(value)
  // Native form consumers must see committed text before synchronous events.
  if (input.value) input.value.value = draft.value
}
function setValue(value: number | null) {
  writeDisplay(value)
  publish(value)
}
function publish(value: number | null | undefined) {
  const ticket = ++revision
  model.value = value
  void nextTick(() => { if (input.value && ticket === revision && finiteNumber(model.value) !== value) writeDisplay(finiteNumber(model.value)) })
}
useFormReset(input, () => {
  composing.value = false
  writeDisplay(finiteNumber(initial))
  publish(initial)
}, () => props.form, {
  state: () => [model.value, draft.value, composing.value],
  restore: () => { if (input.value && !composing.value) input.value.value = draft.value },
})
function commit() {
  if (blocked.value) return
  const parsed = parseNumber(draft.value)
  const number = parsed === undefined ? finiteNumber(model.value) : parsed
  setValue(number === null ? null : clampNumber(number, minimum.value, maximum.value))
}
function nextValue(direction: -1 | 1, loop = false, large = false) {
  const number = parseNumber(draft.value) ?? finiteNumber(model.value)
  const customLarge = large && Number.isFinite(props.largeStep) && props.largeStep! > 0
  return stepNumber(number ?? 0, customLarge ? props.largeStep! : increment.value, direction, minimum.value, maximum.value, loop, large && !customLarge ? 10 : 1)
}
const decreaseDisabled = computed(() => blocked.value || nextValue(-1) === parseNumber(draft.value))
const increaseDisabled = computed(() => blocked.value || nextValue(1) === parseNumber(draft.value))
function move(direction: -1 | 1, loop = false, large = false) {
  if (!input.value || blocked.value) return false
  const next = nextValue(direction, loop, large)
  if (next === parseNumber(draft.value)) return false
  setValue(next)
  return true
}
function onInput(event: Event) {
  if (event.target instanceof HTMLInputElement) {
    if (unavailable.value || props.readonly) writeDisplay(finiteNumber(model.value))
    else if (composing.value || (event instanceof InputEvent && event.isComposing)) draft.value = event.target.value
    else readDraft(event.target.value)
  }
  emit('input', event)
}
function onCompositionEnd(event: CompositionEvent) {
  composing.value = false
  if (!(event.target instanceof HTMLInputElement)) return
  if (blocked.value) writeDisplay(finiteNumber(model.value))
  else if (event.target.matches(':focus')) readDraft(event.target.value)
  else {
    draft.value = event.target.value
    commit()
  }
}
function onKeydown(event: KeyboardEvent) {
  emit('keydown', event)
  if (event.defaultPrevented || event.isComposing || blocked.value || event.ctrlKey || event.metaKey || event.altKey) return
  if (event.shiftKey && !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) return
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) {
    event.preventDefault()
    move(event.key === 'ArrowUp' || event.key === 'PageUp' ? 1 : -1, false, event.shiftKey || event.key.startsWith('Page'))
  } else if (event.key === 'Home' && minimum.value !== undefined) {
    event.preventDefault()
    setValue(minimum.value)
  } else if (event.key === 'End' && maximum.value !== undefined) {
    event.preventDefault()
    setValue(maximum.value)
  } else if (event.key === 'Enter') commit()
}
function onWheel(event: WheelEvent) {
  emit('wheel', event)
  if (event.defaultPrevented || !event.cancelable || blocked.value || !props.wheel || event.ctrlKey || event.metaKey || !Number.isFinite(event.deltaY) || !Number.isFinite(event.deltaX) || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  if (props.wheel !== 'hover' && !input.value?.matches(':focus')) return
  const loop = props.wheelLoop && minimum.value !== undefined && maximum.value !== undefined
  if (move(event.deltaY < 0 ? 1 : -1, loop)) event.preventDefault()
}
function inputAttrs() {
  return Object.fromEntries(Object.entries(attrs).filter(([key]) => !managedAttrs.has(key)))
}
function ariaInvalid() {
  const value = attrs['aria-invalid']
  if (props.invalid || value === true || value === 'true') return 'true'
  if (value === false || value === 'false') return 'false'
  return value === 'grammar' || value === 'spelling' ? value : undefined
}
defineExpose({
  get input() { return input.value },
  focus: (options?: FocusOptions) => input.value?.focus(options),
  blur: () => input.value?.blur(),
  select: () => input.value?.select(),
  stepUp: () => move(1),
  stepDown: () => move(-1),
})
</script>

<template>
  <div class="palm-ui-number-field" :class="[attrs.class, props.ui?.root, props.size && `palm-ui-field-size--${props.size}`, props.appearance && `palm-ui-field-appearance--${props.appearance}`]" :style="attrs.style" :data-steppers="stepperStyle" :data-stepper-appearance="props.stepperAppearance" :dir="typeof attrs.dir === 'string' ? attrs.dir : undefined" :lang="typeof attrs.lang === 'string' ? attrs.lang : undefined" @wheel="onWheel">
    <InputSteppers :variant="stepperStyle" :decrease-disabled="stepperStyle === 'none' || decreaseDisabled" :increase-disabled="stepperStyle === 'none' || increaseDisabled" :hold-to-repeat="props.holdToRepeat" :decrement-label="props.decrementLabel" :increment-label="props.incrementLabel" :decrement-class="props.ui?.decrement" :increment-class="props.ui?.increment" @decrement="move(-1)" @increment="move(1)">
    <input ref="input" v-bind="inputAttrs()" class="palm-ui-input" :class="props.ui?.input" type="text" role="spinbutton" :inputmode="props.inputmode" :form="props.form" :value="draft" :disabled="unavailable" :readonly="props.readonly" :required="props.required" :aria-invalid="ariaInvalid()" :aria-valuemin="minimum" :aria-valuemax="maximum" :aria-valuenow="finiteNumber(model) ?? undefined"
      @input="onInput" @change="commit(); emit('change', $event)" @focus="emit('focus', $event)" @blur="commit(); emit('blur', $event)" @keydown="onKeydown" @compositionstart="composing = true" @compositionend="onCompositionEnd" />
      <template v-if="$slots.decrement" #decrement><slot name="decrement" /></template>
      <template v-if="$slots.increment" #increment><slot name="increment" /></template>
    </InputSteppers>
  </div>
</template>
