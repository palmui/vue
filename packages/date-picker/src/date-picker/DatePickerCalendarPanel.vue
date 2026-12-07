<script setup lang="ts">
import { CalendarDatePicker, DatePickerController, TimePicker, formatTimeValue, type CalendarChangeReason, type CalendarSelectionValue, type DatePickerChangeReason } from '@shelamkoff/date-picker'
import { computed, useTemplateRef } from 'vue'
import { definedPickerOptions } from '@palmui/date-picker'
import { useDatePickerWidget } from './useDatePickerWidget.js'
import type { CalendarPickerOptions, DateTimePickerOptions, TimePickerOptions } from './types.js'

const { value, options } = defineProps<{ value: Date | null; options: DateTimePickerOptions }>()
const emit = defineEmits<{ change: [value: Date | null, reason: DatePickerChangeReason] }>()
const calendar = useTemplateRef<HTMLElement>('calendar')
const time = useTemplateRef<HTMLElement>('time')
const russian = computed(() => /^ru(?:-|$)/i.test(options.locale ?? ''))
const calendarOptions = computed<CalendarPickerOptions>(() => ({
  inline: true, locale: options.locale, minDate: options.minDate, maxDate: options.maxDate,
  disabled: options.disabled, readOnly: options.readOnly, clearable: options.clearable,
  showToday: options.showToday ?? options.showNow, pickerLabel: options.pickerLabel,
  monthYearNavigation: options.monthYearNavigation ?? true, showOutsideDays: options.showOutsideDays,
  showWeekNumbers: options.showWeekNumbers, fixedWeeks: options.fixedWeeks, weekStartsOn: options.weekStartsOn,
  disabledDate: options.disabledDate, now: options.now,
  ...(russian.value ? {
    todayLabel: 'Сегодня', clearLabel: 'Очистить дату', monthLabel: 'Месяц', yearLabel: 'Год',
    previousMonthLabel: 'Предыдущий месяц', nextMonthLabel: 'Следующий месяц',
    previousYearLabel: 'Предыдущий год', nextYearLabel: 'Следующий год',
    previousYearsLabel: 'Предыдущие годы', nextYearsLabel: 'Следующие годы', backToCalendarLabel: 'К календарю',
  } : {}),
}))

const dayKey = (date: Date) => `${date.getFullYear()}/${date.getMonth()}/${date.getDate()}`
const timeOptions = computed<TimePickerOptions>(() => {
  const activeDay = value ? dayKey(value) : ''
  return {
    inline: true, locale: options.locale, disabled: options.disabled || options.readOnly, minuteStep: options.minuteStep,
    visibleRows: options.visibleRows, loop: options.loop, hourLabel: options.hourLabel, minuteLabel: options.minuteLabel,
    minTime: options.minDate && dayKey(options.minDate) === activeDay ? formatTimeValue(options.minDate) : null,
    maxTime: options.maxDate && dayKey(options.maxDate) === activeDay ? formatTimeValue(options.maxDate) : null,
    pickerLabel: russian.value ? 'Выбор времени' : 'Time picker',
  }
})

function emitDate(date: Date, reason: DatePickerChangeReason) {
  emit('change', new DatePickerController(definedPickerOptions(options), date).value, reason)
}

const controls = useDatePickerWidget<CalendarSelectionValue, CalendarPickerOptions, CalendarChangeReason>(
  calendar, () => calendarOptions.value, () => value,
  (element, options) => new CalendarDatePicker(element, options),
  (selected, reason) => {
    if (selected === null) { emit('change', null, 'clear'); return }
    if (!(selected instanceof Date)) return
    if (options.enableTime && value) selected.setHours(value.getHours(), value.getMinutes(), 0, 0)
    emitDate(selected, reason === 'today' ? 'now' : 'select')
  },
)

useDatePickerWidget<string | null, TimePickerOptions, DatePickerChangeReason>(
  time, () => timeOptions.value, () => value ? formatTimeValue(value) : null,
  (element, options) => new TimePicker(element, options),
  (selected, reason) => {
    if (!selected) return
    const [hour, minute] = selected.split(':').map(Number)
    const date = value ? new Date(value) : options.now?.() ?? new Date()
    date.setHours(hour!, minute!, 0, 0)
    emitDate(date, reason)
  },
)
defineExpose({ focus: controls.focus })
</script>

<template>
  <div class="palm-ui-date-picker__calendar-time">
    <div ref="calendar"></div>
    <div v-if="options.enableTime" ref="time" class="palm-ui-date-picker__calendar-time-wheels"></div>
  </div>
</template>
