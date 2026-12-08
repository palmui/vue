<script setup lang="ts" generic="Mode extends CalendarSelectionMode = 'single'">
import type { CalendarSelectionMode, CalendarSelectionValue } from '@shelamkoff/date-picker'
import { formatDateText, formatSelectionText, resolveDateFormat } from '@shelamkoff/date-picker/core'
import { computed } from 'vue'
import { mountDatePickerField, normalizeCalendarSelection, type NativeDatePickerFieldOptions, type NativePickerChangeReason } from '@palmui/date-picker'
import { useNativePickerField } from './date-picker/useNativePickerField.js'
import PickerSsrFallback from './date-picker/PickerSsrFallback.vue'
import type { DatePickerProps, DatePickerValue } from './date-picker/types.js'

const props = defineProps<DatePickerProps<Mode>>()
const model = defineModel<DatePickerValue<Mode>>()
const emit = defineEmits<{ change: [value: DatePickerValue<Mode>, reason: NativePickerChangeReason] }>()
const { host, ready, open, close, focus } = useNativePickerField<CalendarSelectionValue, NativeDatePickerFieldOptions>(
  () => ({ name: props.name, form: props.form, label: props.label, appearance: props.appearance, size: props.size, radius: props.radius, options: props.options, format: props.format }), () => model.value, mountDatePickerField,
  (value, reason) => { const selected = value as DatePickerValue<Mode>; model.value = selected; emit('change', selected, reason) },
)
const fallback = computed(() => {
  const format = resolveDateFormat(props.format ?? 'locale', props.options?.locale)
  const mode = props.options?.mode ?? 'single'
  const value = normalizeCalendarSelection(model.value, mode)
  return value instanceof Date && props.options?.enableTime && mode === 'single' ? formatDateText(value, format, true) : formatSelectionText(value, format)
})
defineExpose({ open, close, focus })
</script>
<template>
  <div ref="host" style="display: contents">
    <PickerSsrFallback v-if="!ready" :name="name" :form="form" :label="label" :appearance="appearance" :size="size" :radius="radius" :value="fallback ?? ''" :inline="options?.inline" :disabled="options?.disabled" :id="options?.triggerId ?? undefined" :aria-label="options?.ariaLabel ?? undefined" :aria-labelledby="options?.ariaLabelledby ?? undefined" :described-by="options?.ariaDescribedby ?? undefined" :placeholder="options?.placeholder" />
  </div>
</template>
