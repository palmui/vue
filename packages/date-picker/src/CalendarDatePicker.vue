<script setup lang="ts">
import type { CalendarSelectionValue } from '@shelamkoff/date-picker'
import { computed } from 'vue'
import { mountCalendarDatePickerField, resolveCalendarDatePickerFieldPresentation, type NativeCalendarDatePickerFieldOptions, type NativePickerChangeReason } from '@palmui/date-picker'
import { useNativePickerField } from './date-picker/useNativePickerField.js'
import PickerSsrFallback from './date-picker/PickerSsrFallback.vue'
import type { CalendarDatePickerProps } from './date-picker/types.js'

const props = defineProps<CalendarDatePickerProps>()
const model = defineModel<CalendarSelectionValue>()
const emit = defineEmits<{ change: [value: CalendarSelectionValue, reason: NativePickerChangeReason] }>()
const fieldOptions = () => ({ name: props.name, form: props.form, label: props.label, appearance: props.appearance, size: props.size, radius: props.radius, options: props.options, format: props.format, id: props.id, ariaLabel: props.ariaLabel, ariaLabelledby: props.ariaLabelledby, describedBy: props.describedBy, invalid: props.invalid, align: props.align })
const { host, ready, open, close, focus } = useNativePickerField<CalendarSelectionValue, NativeCalendarDatePickerFieldOptions>(
  fieldOptions, () => model.value, mountCalendarDatePickerField,
  (value, reason) => { const selected = value; model.value = selected; emit('change', selected, reason) },
)
const fallback = computed(() => resolveCalendarDatePickerFieldPresentation({ ...fieldOptions(), value: model.value }))
defineExpose({ open, close, focus })
</script>
<template>
  <div ref="host" style="display: contents">
    <PickerSsrFallback v-if="!ready" :presentation="fallback" />
  </div>
</template>
