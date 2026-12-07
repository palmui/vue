<script setup lang="ts">
import { DatePicker as WheelWidget, DatePickerController, type DatePickerChangeReason } from '@shelamkoff/date-picker'
import { computed, useTemplateRef } from 'vue'
import { definedPickerOptions } from '@palmui/date-picker'
import DatePickerField from './DatePickerField.vue'
import DatePickerCalendarPanel from './DatePickerCalendarPanel.vue'
import { dateTextPlaceholder, formatDateText, parseDateText, resolveDateFormat } from '@shelamkoff/date-picker/core'
import { useDatePickerWidget } from './useDatePickerWidget.js'
import type { DateTimePickerOptions, DateTimePickerProps } from './types.js'

const { name, form, label, options, appearance, size, radius, format = 'locale' } = defineProps<DateTimePickerProps>()
const model = defineModel<Date | null>()
const emit = defineEmits<{ change: [value: Date | null, reason: DatePickerChangeReason | 'input'] }>()
const host = useTemplateRef<HTMLElement>('host')
const field = useTemplateRef<InstanceType<typeof DatePickerField>>('field')
const calendar = useTemplateRef<InstanceType<typeof DatePickerCalendarPanel>>('calendar')
const russian = computed(() => /^ru(?:-|$)/i.test(options?.locale ?? ''))
const settings = computed<DateTimePickerOptions>(() => ({
  ...(russian.value ? {
    pickerLabel: 'Выбор даты', nowLabel: 'Сейчас', clearLabel: 'Очистить дату',
    dayLabel: 'День', monthLabel: 'Месяц', yearLabel: 'Год', hourLabel: 'Часы', minuteLabel: 'Минуты',
  } : {}),
  ...options,
  inline: true,
  clearable: Boolean(options?.inline && options.clearable),
}))
const displayFormat = computed(() => resolveDateFormat(format, options?.locale))
const display = computed(() => model.value ? formatDateText(model.value, displayFormat.value, options?.enableTime) : '')
const formValue = computed(() => model.value ? formatDateText(model.value, 'iso', options?.enableTime) : '')

function change(value: Date | null, reason: DatePickerChangeReason | 'input') {
  model.value = value
  emit('change', value, reason)
}
function submit(text: string) {
  const date = text ? parseDateText(text, displayFormat.value, options?.enableTime, model.value) : null
  if (date === undefined) return false
  const value = date ? new DatePickerController(definedPickerOptions(settings.value), date).value : null
  change(value, text ? 'input' : 'clear')
  return true
}

function calendarChange(value: Date | null, reason: DatePickerChangeReason) {
  change(value, reason)
  if (!options?.inline && reason === 'clear') field.value?.close(true)
}

function focusPicker() { if (options?.view === 'calendar') calendar.value?.focus(); else controls.focus() }

const controls = useDatePickerWidget<Date | null, DateTimePickerOptions, DatePickerChangeReason>(
  host, () => ({ ...settings.value, disabled: options?.disabled || options?.readOnly }), () => model.value ?? null,
  (element, options) => new WheelWidget(element, options), change,
)
defineExpose({ open: () => field.value?.open(), close: () => field.value?.close(), focus: () => field.value?.focus() })
</script>

<template>
  <DatePickerField ref="field" :name="name" :form="form" :form-value="formValue" :label="label" :appearance="appearance" :size="size" :radius="radius" :id="options?.triggerId ?? undefined" :aria-label="options?.ariaLabel ?? undefined"
    :aria-labelledby="options?.ariaLabelledby ?? undefined" :described-by="options?.ariaDescribedby ?? undefined"
    :inline="options?.inline" :disabled="options?.disabled" :readonly="options?.readOnly" :clearable="options?.clearable" :invalid="options?.invalid"
    :dialog-label="settings.pickerLabel ?? 'Date picker'" :clear-label="settings.clearLabel ?? 'Clear date'"
    :placeholder="options?.placeholder ?? dateTextPlaceholder(displayFormat, options?.enableTime ?? false)"
    :invalid-message="russian ? 'Введите корректную дату.' : 'Enter a valid date.'"
    :align="options?.popoverAlign" :wide="options?.enableTime && options?.view !== 'calendar'" :value="display" :display-value="model && options?.formatValue ? options.formatValue(new Date(model.getTime())) : undefined"
    :submit="submit" @focus-picker="focusPicker">
    <DatePickerCalendarPanel v-if="options?.view === 'calendar'" ref="calendar" :value="model ?? null" :options="settings" @change="calendarChange" />
    <div v-else ref="host" class="palm-ui-date-picker__mount"></div>
  </DatePickerField>
</template>
