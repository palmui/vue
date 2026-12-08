<script setup lang="ts" generic="Mode extends CalendarSelectionMode = 'single'">
import type { CalendarSelectionMode, CalendarSelectionValue } from '@shelamkoff/date-picker'
import { computed } from 'vue'
import { mountDatePickerField, resolveDatePickerFieldPresentation, type NativeDatePickerFieldOptions, type NativePickerChangeReason } from '@palmui/date-picker'
import { useNativePickerField } from './date-picker/useNativePickerField.js'
import PickerSsrFallback from './date-picker/PickerSsrFallback.vue'
import type { DatePickerProps, DatePickerValue } from './date-picker/types.js'

const props = defineProps<DatePickerProps<Mode>>()
const model = defineModel<DatePickerValue<Mode>>()
const emit = defineEmits<{ change: [value: DatePickerValue<Mode>, reason: NativePickerChangeReason] }>()
const fieldOptions = () => ({ name: props.name, form: props.form, label: props.label, appearance: props.appearance, size: props.size, radius: props.radius, options: props.options, format: props.format })
const { host, ready, open, close, focus } = useNativePickerField<CalendarSelectionValue, NativeDatePickerFieldOptions>(
  fieldOptions, () => model.value, mountDatePickerField,
  (value, reason) => { const selected = value as DatePickerValue<Mode>; model.value = selected; emit('change', selected, reason) },
)
const fallback = computed(() => resolveDatePickerFieldPresentation({ ...fieldOptions(), value: model.value }))
defineExpose({ open, close, focus })
</script>
<template>
  <div ref="host" style="display: contents">
    <PickerSsrFallback v-if="!ready" :presentation="fallback" />
  </div>
</template>
