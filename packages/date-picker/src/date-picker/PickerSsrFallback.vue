<script setup lang="ts">
import { computed, useId } from 'vue'
import type { PickerFieldPresentation } from '@palmui/date-picker'
const { presentation: p } = defineProps<{ presentation: PickerFieldPresentation }>()
const id = useId()
const inputId = computed(() => p.id ?? id + '-input')
const values = computed(() => typeof p.formValue === 'string' ? [p.formValue] : p.formValue ?? [])
const description = computed(() => [p.hint ? id + '-hint' : '', p.describedBy].filter(Boolean).join(' ') || undefined)
</script>
<template>
  <div :class="['palm-ui-date-picker', `palm-ui-field-appearance--${p.appearance ?? 'filled'}`]" :data-palm-radius="p.radius">
    <template v-if="p.name">
      <input v-for="(entry, index) in values" :key="index" type="hidden" :name="p.name" :form="p.form" :disabled="p.disabled" :value="entry" />
    </template>
    <template v-if="!p.inline">
      <label v-if="p.label" :for="inputId" class="palm-ui-field__label">{{ p.label }}</label>
      <div class="palm-ui-date-picker__field"><span class="palm-ui-input-shell">
        <input :id="inputId" type="text" :class="['palm-ui-input', p.size && `palm-ui-field-size--${p.size}`]" :value="p.displayValue ?? p.value" :placeholder="p.placeholder" :form="p.form" :disabled="p.disabled" readonly :aria-label="p.ariaLabel ?? (!p.label && !p.ariaLabelledby ? p.dialogLabel : undefined)" :aria-labelledby="p.ariaLabelledby" :aria-describedby="description" :aria-invalid="p.invalid ? 'true' : undefined" />
      </span></div>
      <span v-if="p.hint" :id="id + '-hint'" class="palm-ui-field__hint">{{ p.hint }}</span>
    </template>
    <template v-else>
      <span v-if="p.label" class="palm-ui-field__label">{{ p.label }}</span>
      <span>{{ p.displayValue ?? p.value }}</span>
    </template>
  </div>
</template>
