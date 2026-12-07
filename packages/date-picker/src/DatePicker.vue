<script setup lang="ts" generic="Mode extends CalendarSelectionMode = 'single'">
import type { CalendarChangeReason, CalendarSelectionMode, CalendarSelectionValue, DatePickerChangeReason } from '@shelamkoff/date-picker'
import { computed, useTemplateRef } from 'vue'
import CalendarDatePicker from './CalendarDatePicker.vue'
import DateTimePicker from './date-picker/DateTimePicker.vue'
import type { CalendarPickerOptions, DatePickerProps, DatePickerValue } from './date-picker/types.js'

const { options, ...field } = defineProps<DatePickerProps<Mode>>()
const model = defineModel<DatePickerValue<Mode>>()
const emit = defineEmits<{ change: [value: DatePickerValue<Mode>, reason: CalendarChangeReason | DatePickerChangeReason | 'input'] }>()
const wheel = useTemplateRef<InstanceType<typeof DateTimePicker>>('wheel')
const calendar = useTemplateRef<InstanceType<typeof CalendarDatePicker>>('calendar')
const mode = computed(() => options?.mode ?? 'single')
const useCalendar = computed(() => mode.value !== 'single' || (options?.view === 'calendar' && !options.enableTime))
const calendarOptions = computed<CalendarPickerOptions>(() => {
  const { formatValue, ...settings } = options ?? {}
  return {
    ...settings,
    mode: mode.value,
    showToday: settings.showToday ?? settings.showNow,
    formatValue: formatValue && mode.value === 'single' ? value => value instanceof Date ? formatValue(value) : '' : null,
  }
})

function change(value: CalendarSelectionValue, reason: CalendarChangeReason | DatePickerChangeReason | 'input') {
  model.value = value as DatePickerValue<Mode>
  emit('change', model.value, reason === 'today' && mode.value === 'single' ? 'now' : reason)
}

defineExpose({
  open: () => (calendar.value ?? wheel.value)?.open(),
  close: () => (calendar.value ?? wheel.value)?.close(),
  focus: () => (calendar.value ?? wheel.value)?.focus(),
})
</script>

<template>
  <CalendarDatePicker v-if="useCalendar" ref="calendar" v-bind="field" :options="calendarOptions" :model-value="model ?? null"
    :id="options?.triggerId ?? undefined" :aria-label="options?.ariaLabel ?? undefined"
    :aria-labelledby="options?.ariaLabelledby ?? undefined" :described-by="options?.ariaDescribedby ?? undefined"
    :invalid="options?.invalid" :align="options?.popoverAlign" @change="change" />
  <DateTimePicker v-else ref="wheel" v-bind="field" :options="options" :model-value="model instanceof Date ? model : null" @change="change" />
</template>
