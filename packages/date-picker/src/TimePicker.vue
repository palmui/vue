<script setup lang="ts">
import { computed } from 'vue'
import { mountTimePickerField, resolveTimePickerFieldPresentation, type NativeTimePickerFieldOptions, type NativePickerChangeReason } from '@palmui/date-picker'
import { useNativePickerField } from './date-picker/useNativePickerField.js'
import PickerSsrFallback from './date-picker/PickerSsrFallback.vue'
import type { TimePickerProps } from './date-picker/types.js'

const props = defineProps<TimePickerProps>()
const model = defineModel<string | null>()
const emit = defineEmits<{ change: [value: string | null, reason: NativePickerChangeReason] }>()
const fieldOptions = () => ({ name: props.name, form: props.form, label: props.label, appearance: props.appearance, size: props.size, radius: props.radius, options: props.options })
const { host, ready, open, close, focus } = useNativePickerField<string | null, NativeTimePickerFieldOptions>(
  fieldOptions, () => model.value, mountTimePickerField,
  (value, reason) => { const selected = value; model.value = selected; emit('change', selected, reason) },
)
const fallback = computed(() => resolveTimePickerFieldPresentation({ ...fieldOptions(), value: model.value }))
defineExpose({ open, close, focus })
</script>
<template>
  <div ref="host" style="display: contents">
    <PickerSsrFallback v-if="!ready" :presentation="fallback" />
  </div>
</template>
