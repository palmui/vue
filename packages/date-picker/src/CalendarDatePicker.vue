<script setup lang="ts">
import { CalendarDatePicker as CalendarWidget, CalendarSelectionController, type CalendarChangeReason, type CalendarSelectionValue } from '@shelamkoff/date-picker'
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { IconCheck } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import DatePickerField from './date-picker/DatePickerField.vue'
import { dateTextPlaceholder, formatSelectionText, parseSelectionText, resolveDateFormat } from '@shelamkoff/date-picker/core'
import { defaultDateRangePresets, normalizeCalendarSelection, calendarFormValue, inclusiveRangeDays, definedPickerOptions } from '@palmui/date-picker'
import { useDatePickerWidget } from './date-picker/useDatePickerWidget.js'
import type { CalendarDatePickerProps, CalendarPickerOptions } from './date-picker/types.js'

const { name, form, label, options, appearance, size, radius, id, ariaLabel, ariaLabelledby, describedBy, invalid, align, format = 'locale' } = defineProps<CalendarDatePickerProps>()
const model = defineModel<CalendarSelectionValue>()
const emit = defineEmits<{ change: [value: CalendarSelectionValue, reason: CalendarChangeReason | 'input'] }>()
const host = useTemplateRef<HTMLElement>('host')
const field = useTemplateRef<InstanceType<typeof DatePickerField>>('field')
const russian = computed(() => /^ru(?:-|$)/i.test(options?.locale ?? ''))
const mode = computed(() => options?.mode ?? 'single')
const confirming = computed(() => mode.value === 'range' && Boolean(options?.confirm))
const draft = shallowRef<CalendarSelectionValue>()
const presets = computed(() => mode.value !== 'range' || !options?.presets ? []
  : options.presets === true ? defaultDateRangePresets(russian.value) : options.presets)
const twoMonths = computed(() => mode.value === 'range' && options?.months === 2)
const rangeWidth = computed(() => twoMonths.value ? presets.value.length ? 'both' : 'months'
  : presets.value.length ? 'presets' : undefined)
const settings = computed<CalendarPickerOptions>(() => ({
  ...(russian.value ? {
    pickerLabel: 'Выбор даты', todayLabel: 'Сегодня', clearLabel: 'Очистить дату',
    previousMonthLabel: 'Предыдущий месяц', nextMonthLabel: 'Следующий месяц', monthLabel: 'Месяц', yearLabel: 'Год',
    previousYearLabel: 'Предыдущий год', nextYearLabel: 'Следующий год',
    previousYearsLabel: 'Предыдущие годы', nextYearsLabel: 'Следующие годы', backToCalendarLabel: 'К календарю',
  } : {}),
  monthYearNavigation: true,
  ...options,
  mode: mode.value,
  inline: true,
  months: twoMonths.value ? 2 : 1,
  clearable: Boolean(options?.inline && options.clearable),
  formatValue: null,
}))

function selectedValue(): CalendarSelectionValue { return normalizeCalendarSelection(model.value, mode.value) }

const displayFormat = computed(() => resolveDateFormat(format, options?.locale))
const display = computed(() => formatSelectionText(selectedValue(), displayFormat.value))
const formValue = computed(() => calendarFormValue(selectedValue()))
const calendarValue = computed(() => confirming.value && draft.value !== undefined ? draft.value : selectedValue())
const pending = computed(() => {
  const value = calendarValue.value
  return value && 'start' in value ? value : null
})
const days = computed(() => inclusiveRangeDays(calendarValue.value))
const count = computed(() => {
  const day = new Intl.NumberFormat(options?.locale, { style: 'unit', unit: 'day', unitDisplay: 'long' })
  return day.format(days.value)
})
const availablePresets = computed(() => {
  if (!presets.value.length) return []
  const today = settings.value.now?.() ?? new Date()
  return presets.value.map(({ label, value }) => {
    const range = typeof value === 'function' ? value(new Date(today)) : value
    return { label, value: range.start && range.end ? validSelection(range) : undefined }
  })
})
const placeholder = computed(() => {
  const date = dateTextPlaceholder(displayFormat.value, false)
  return options?.placeholder ?? (mode.value === 'range' ? `${date} – ${date}` : date)
})

function change(value: CalendarSelectionValue, reason: CalendarChangeReason | 'input') {
  model.value = value
  emit('change', value, reason)
}
function submit(text: string) {
  const parsed = parseSelectionText(text, displayFormat.value, mode.value)
  if (parsed === undefined) return false
  const value = validSelection(parsed)
  if (value === undefined || (text && confirming.value && (!value || !('end' in value) || !value.end))) return false
  change(value, text ? 'input' : 'clear')
  return true
}
function validSelection(value: CalendarSelectionValue) {
  try { return new CalendarSelectionController(definedPickerOptions(settings.value), value).value }
  catch (error) { if (error instanceof RangeError) return undefined; throw error }
}
function matchesRange(value: CalendarSelectionValue | undefined) {
  return value && 'start' in value && value.start && value.end && value.start.getTime() === pending.value?.start?.getTime()
    && value.end?.getTime() === pending.value?.end?.getTime()
}
function resetDraft() { draft.value = undefined }
function cancel() { resetDraft(); field.value?.close(true) }
function apply() {
  if (!pending.value?.start || !pending.value.end || options?.disabled || options?.readOnly) return
  change(pending.value, 'select')
  resetDraft()
  field.value?.close(true)
}
function select(value: CalendarSelectionValue, reason: CalendarChangeReason) {
  if (confirming.value) {
    draft.value = value
    return
  }
  change(value, reason)
  const completed = mode.value !== 'range' || Boolean(value && 'end' in value && value.end)
  if (!options?.inline && (reason === 'clear' || (completed && (options?.closeOnSelect ?? mode.value !== 'multiple')))) field.value?.close(true)
}

const controls = useDatePickerWidget<CalendarSelectionValue, CalendarPickerOptions, CalendarChangeReason>(
  host, () => settings.value, () => calendarValue.value,
  (element, options) => new CalendarWidget(element, options), select,
  (next, previous) => next.mode !== previous.mode,
)
watch([model, mode, confirming], resetDraft)
defineExpose({ open: () => field.value?.open(), close: () => field.value?.close(), focus: () => field.value?.focus() })
</script>

<template>
  <DatePickerField ref="field" :name="name" :form="form" :form-value="formValue" :label="label" :appearance="appearance" :size="size" :radius="radius" :inline="options?.inline" :disabled="options?.disabled" :readonly="options?.readOnly" :clearable="options?.clearable"
    :id="id" :aria-label="ariaLabel" :aria-labelledby="ariaLabelledby" :described-by="describedBy" :invalid="invalid" :align="align" :range-width="rangeWidth"
    :dialog-label="settings.pickerLabel ?? 'Date picker'" :clear-label="settings.clearLabel ?? 'Clear date'" :placeholder="placeholder"
    :invalid-message="russian ? 'Введите допустимую дату или диапазон.' : 'Enter a selectable date or range.'"
    :value="display" :display-value="options?.formatValue?.(selectedValue(), mode)" :submit="submit" @focus-picker="controls.focus" @open-change="resetDraft">
    <div class="palm-ui-date-picker__range-layout" :class="{ 'palm-ui-date-picker__range-layout--presets': presets.length }">
      <div v-if="presets.length" class="palm-ui-date-picker__presets" role="group" :aria-label="russian ? 'Готовые диапазоны' : 'Range presets'">
        <button v-for="preset in availablePresets" :key="preset.label" type="button" class="sdp-calendar__action"
          :aria-pressed="Boolean(matchesRange(preset.value))" :disabled="!preset.value || options?.readOnly || options?.disabled"
          @click="preset.value && select(preset.value, 'select')">
          {{ preset.label }}
          <IconCheck v-if="matchesRange(preset.value)" :size="16" aria-hidden="true" />
        </button>
      </div>
      <div ref="host" class="palm-ui-date-picker__mount"></div>
    </div>
    <div v-if="confirming" class="palm-ui-date-picker__range-footer">
      <span aria-live="polite">{{ formatSelectionText(calendarValue, displayFormat) }}{{ days ? ` · ${count}` : '' }}</span>
      <Button variant="ghost" size="sm" @click="cancel">{{ russian ? 'Отмена' : 'Cancel' }}</Button>
      <Button size="sm" :disabled="!days || options?.readOnly || options?.disabled" @click="apply">{{ russian ? 'Применить' : 'Apply' }}</Button>
    </div>
  </DatePickerField>
</template>
