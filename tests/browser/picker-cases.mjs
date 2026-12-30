import { CalendarDatePicker, DatePicker, PeriodPicker } from '@palmui/vue-date-picker'

export function pickerCase(kind) {
  // Construct local civil dates in both renderer time zones.
  const day = n => new Date(2026, 6, n)
  const common = { name: 'value', label: 'Selection', form: 'external' }
  if (kind === 'date') return [DatePicker, {
    ...common, format: 'dmy', modelValue: day(1), options: { locale: 'en', minDate: day(14) },
  }]
  if (kind === 'multiple' || kind === 'range' || kind === 'inline') return [CalendarDatePicker, {
    ...common, format: 'iso',
    modelValue: kind === 'multiple' ? [day(8), day(14)] : { start: day(8), end: day(14) },
    options: { locale: 'en', mode: kind === 'multiple' ? 'multiple' : 'range', inline: kind === 'inline' },
  }]
  return [PeriodPicker, {
    ...common, modelValue: '7/2026', options: { locale: 'en', precision: 'month', disabled: kind === 'disabled' },
  }]
}
