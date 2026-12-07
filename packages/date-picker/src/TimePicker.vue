<script setup lang="ts">
import { TimePicker as TimeWidget, normalizeTimeValue, type DatePickerChangeReason } from '@shelamkoff/date-picker'
import { computed, useTemplateRef } from 'vue'
import { definedPickerOptions } from '@palmui/date-picker'
import DatePickerField from './date-picker/DatePickerField.vue'
import { useDatePickerWidget } from './date-picker/useDatePickerWidget.js'
import type { TimePickerOptions, TimePickerProps } from './date-picker/types.js'

const { name, form, label, options, appearance, size, radius } = defineProps<TimePickerProps>()
const model = defineModel<string | null>()
const emit = defineEmits<{ change: [value: string | null, reason: DatePickerChangeReason | 'input'] }>()
const host = useTemplateRef<HTMLElement>('host')
const field = useTemplateRef<InstanceType<typeof DatePickerField>>('field')
const russian = computed(() => /^ru(?:-|$)/i.test(options?.locale ?? ''))
const hint = computed(() => {
  const step = Math.trunc(options?.minuteStep ?? 1)
  if (step >= 2 && step <= 30) return russian.value ? `Шаг выбора минут — ${step} мин.` : `Minute step: ${step} min.`
})
const invalidMessage = computed(() => [
  russian.value ? 'Введите допустимое время в формате ЧЧ:ММ.' : 'Enter an available time in HH:mm format.',
  hint.value,
].filter(Boolean).join(' '))
const settings = computed<TimePickerOptions>(() => ({
  ...(russian.value ? { pickerLabel: 'Выбор времени', nowLabel: 'Сейчас', clearLabel: 'Очистить время', hourLabel: 'Часы', minuteLabel: 'Минуты' } : {}),
  ...options,
  inline: true,
  clearable: Boolean(options?.inline && options.clearable),
}))

function change(value: string | null, reason: DatePickerChangeReason | 'input') {
  model.value = value
  emit('change', value, reason)
}
function submit(text: string) {
  if (!text) { change(null, 'clear'); return true }
  if (!/^\d{1,2}:\d{2}$/.test(text)) return false
  const typed = text.padStart(5, '0')
  let value: string
  try { value = normalizeTimeValue(typed, definedPickerOptions(settings.value)) }
  catch (error) { if (error instanceof RangeError) return false; throw error }
  if (value !== typed) return false
  change(value, 'input')
  return true
}

const controls = useDatePickerWidget<string | null, TimePickerOptions, DatePickerChangeReason>(
  host, () => settings.value, () => model.value ?? null,
  (element, options) => new TimeWidget(element, options), change,
)
defineExpose({ open: () => field.value?.open(), close: () => field.value?.close(), focus: () => field.value?.focus() })
</script>

<template>
  <DatePickerField ref="field" :name="name" :form="form" :form-value="model ?? ''" :label="label" :appearance="appearance" :size="size" :radius="radius" :id="options?.triggerId ?? undefined" :aria-label="options?.ariaLabel ?? undefined"
    :aria-labelledby="options?.ariaLabelledby ?? undefined" :described-by="options?.ariaDescribedby ?? undefined"
    :inline="options?.inline" :disabled="options?.disabled" :clearable="options?.clearable" :invalid="options?.invalid"
    :dialog-label="settings.pickerLabel ?? 'Time picker'" :clear-label="settings.clearLabel ?? 'Clear time'"
    :placeholder="options?.placeholder ?? 'HH:mm'" :invalid-message="invalidMessage" :hint="hint"
    :align="options?.popoverAlign" :value="model ?? ''" :display-value="model ? options?.formatValue?.(model) : undefined" :submit="submit" time @focus-picker="controls.focus">
    <div ref="host" class="palm-ui-date-picker__mount"></div>
  </DatePickerField>
</template>
