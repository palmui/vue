<script setup lang="ts">
import { useId } from 'vue'
import type { PickerFieldProps } from './types.js'
const props = defineProps<PickerFieldProps & { value: string; id?: string | undefined; ariaLabel?: string | undefined; ariaLabelledby?: string | undefined; describedBy?: string | undefined; placeholder?: string | undefined; disabled?: boolean | undefined; inline?: boolean | undefined }>()
const id = useId()
</script>
<template>
  <div :class="['palm-ui-date-picker', `palm-ui-field-appearance--${appearance ?? 'filled'}`]" :data-palm-radius="radius">
    <label v-if="label" :for="props.id ?? id" class="palm-ui-field__label">{{ label }}</label>
    <div v-if="!inline" class="palm-ui-date-picker__field"><span class="palm-ui-input-shell">
      <input :id="props.id ?? id" type="text" :class="['palm-ui-input', size && `palm-ui-field-size--${size}`]" :value="value" :placeholder="placeholder" :disabled="disabled" readonly :aria-label="ariaLabel" :aria-labelledby="ariaLabelledby" :aria-describedby="describedBy" />
    </span></div>
    <span v-else>{{ value }}</span>
  </div>
</template>
