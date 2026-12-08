<script setup lang="ts">
import type { CalendarSelectionValue } from '@shelamkoff/date-picker'
import { formatSelectionText, resolveDateFormat } from '@shelamkoff/date-picker/core'
import { computed } from 'vue'
import { mountCalendarDatePickerField, normalizeCalendarSelection, type NativeCalendarDatePickerFieldOptions, type NativePickerChangeReason } from '@palmui/date-picker'
import { useNativePickerField } from './date-picker/useNativePickerField.js'
import PickerSsrFallback from './date-picker/PickerSsrFallback.vue'
import type { CalendarDatePickerProps } from './date-picker/types.js'

const props = defineProps<CalendarDatePickerProps>()
const model = defineModel<CalendarSelectionValue>()
const emit = defineEmits<{ change: [value: CalendarSelectionValue, reason: NativePickerChangeReason] }>()
const { host, ready, open, close, focus } = useNativePickerField<CalendarSelectionValue, NativeCalendarDatePickerFieldOptions>(
  () => ({ name: props.name, form: props.form, label: props.label, appearance: props.appearance, size: props.size, radius: props.radius, options: props.options, format: props.format, id: props.id, ariaLabel: props.ariaLabel, ariaLabelledby: props.ariaLabelledby, describedBy: props.describedBy, invalid: props.invalid, align: props.align }), () => model.value, mountCalendarDatePickerField,
  (value, reason) => { const selected = value; model.value = selected; emit('change', selected, reason) },
)
const fallback = computed(() => formatSelectionText(normalizeCalendarSelection(model.value, props.options?.mode ?? 'single'), resolveDateFormat(props.format ?? 'locale', props.options?.locale)))
defineExpose({ open, close, focus })
</script>
<template>
  <div ref="host" style="display: contents">
    <PickerSsrFallback v-if="!ready" :name="name" :form="form" :label="label" :appearance="appearance" :size="size" :radius="radius" :value="fallback ?? ''" :inline="options?.inline" :disabled="options?.disabled" :id="id" :aria-label="ariaLabel" :aria-labelledby="ariaLabelledby" :described-by="describedBy" :placeholder="options?.placeholder" />
  </div>
</template>
