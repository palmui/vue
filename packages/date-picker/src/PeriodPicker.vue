<script setup lang="ts">
import { createPeriodPicker, parsePeriodValue } from '@shelamkoff/date-picker'
import { computed, useTemplateRef } from 'vue'
import DatePickerField from './date-picker/DatePickerField.vue'
import { useDatePickerWidget } from './date-picker/useDatePickerWidget.js'
import type { PeriodPickerOptions, PeriodPickerProps } from './date-picker/types.js'

const { name, form, label, options, appearance, size, radius } = defineProps<PeriodPickerProps>()
const model = defineModel<string | null>()
const emit = defineEmits<{ change: [value: string | null, reason: 'select' | 'clear' | 'input'] }>()
const host = useTemplateRef<HTMLElement>('host')
const field = useTemplateRef<InstanceType<typeof DatePickerField>>('field')
const precision = computed(() => options?.precision ?? 'month')
const russian = computed(() => /^ru(?:-|$)/i.test(options?.locale ?? ''))
const settings = computed<PeriodPickerOptions>(() => ({
  ...(russian.value ? {
    pickerLabel: precision.value === 'month' ? 'Выбор месяца' : 'Выбор года',
    previousLabel: 'Предыдущие годы', nextLabel: 'Следующие годы',
    previousYearLabel: 'Предыдущий год', nextYearLabel: 'Следующий год', clearLabel: 'Очистить период',
  } : {}),
  ...options,
  precision: precision.value,
  clearable: Boolean(options?.inline && options.clearable),
}))
const selected = computed(() => model.value ? parsePeriodValue(model.value, precision.value) : null)

function change(value: string | null, reason: 'select' | 'clear' | 'input') {
  model.value = value
  emit('change', value, reason)
}
function submit(text: string) {
  if (!text) { change(null, 'clear'); return true }
  const value = parsePeriodValue(text, precision.value)
  const min = settings.value.min ? parsePeriodValue(settings.value.min, precision.value) : null
  const max = settings.value.max ? parsePeriodValue(settings.value.max, precision.value) : null
  if (!value || (min && value < min) || (max && value > max)) return false
  change(value, 'input')
  return true
}

const controls = useDatePickerWidget<string | null, PeriodPickerOptions, 'select' | 'clear'>(
  host, () => settings.value, () => selected.value,
  (element, options) => createPeriodPicker(element, options),
  (value, reason) => {
    change(value, reason)
    if (!options?.inline && options?.view !== 'wheel') field.value?.close(true)
  },
  (next, previous) => next.precision !== previous.precision || next.view !== previous.view,
)
defineExpose({ open: () => field.value?.open(), close: () => field.value?.close(), focus: () => field.value?.focus() })
</script>

<template>
  <DatePickerField ref="field" :name="name" :form="form" :form-value="selected ?? ''" :label="label" :appearance="appearance" :size="size" :radius="radius" :inline="options?.inline"
    :disabled="options?.disabled" :readonly="options?.readOnly" :clearable="options?.clearable"
    :dialog-label="settings.pickerLabel ?? (precision === 'month' ? 'Choose month' : 'Choose year')" :clear-label="settings.clearLabel ?? 'Clear period'"
    :placeholder="precision === 'month' ? 'YYYY-MM' : 'YYYY'"
    :invalid-message="russian ? 'Введите допустимый период.' : 'Enter a selectable period.'"
    :value="selected ?? ''" :submit="submit" @focus-picker="controls.focus">
    <div ref="host" class="palm-ui-date-picker__mount"></div>
  </DatePickerField>
</template>
