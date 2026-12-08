<script setup lang="ts">
import { mountTimePickerField, type NativeTimePickerFieldOptions, type NativePickerChangeReason } from '@palmui/date-picker'
import { useNativePickerField } from './date-picker/useNativePickerField.js'
import PickerSsrFallback from './date-picker/PickerSsrFallback.vue'
import type { TimePickerProps } from './date-picker/types.js'

const props = defineProps<TimePickerProps>()
const model = defineModel<string | null>()
const emit = defineEmits<{ change: [value: string | null, reason: NativePickerChangeReason] }>()
const { host, ready, open, close, focus } = useNativePickerField<string | null, NativeTimePickerFieldOptions>(
  () => ({ name: props.name, form: props.form, label: props.label, appearance: props.appearance, size: props.size, radius: props.radius, options: props.options }), () => model.value, mountTimePickerField,
  (value, reason) => { const selected = value; model.value = selected; emit('change', selected, reason) },
)
const fallback = model
defineExpose({ open, close, focus })
</script>
<template>
  <div ref="host" style="display: contents">
    <PickerSsrFallback v-if="!ready" :name="name" :form="form" :label="label" :appearance="appearance" :size="size" :radius="radius" :value="fallback ?? ''" :inline="options?.inline" :disabled="options?.disabled" :id="options?.triggerId ?? undefined" :aria-label="options?.ariaLabel ?? undefined" :aria-labelledby="options?.ariaLabelledby ?? undefined" :described-by="options?.ariaDescribedby ?? undefined" :placeholder="options?.placeholder ?? 'HH:mm'" />
  </div>
</template>
