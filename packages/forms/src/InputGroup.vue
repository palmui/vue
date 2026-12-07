<script setup lang="ts">
import { useId } from 'vue'
import Field from './Field.vue'
import type { InputGroupProps, InputGroupSlotContext } from './input-group.types.js'

const {
  controlId, label, hint, error, appearance, size, showDividers = true, required = false, disabled = false, readonly = false,
} = defineProps<InputGroupProps>()
defineSlots<{
  default(props: InputGroupSlotContext): unknown
  start?(props: InputGroupSlotContext): unknown
  end?(props: InputGroupSlotContext): unknown
}>()
const labelId = `input-group-${useId()}`
</script>

<template>
  <Field v-slot="{ id, describedBy, invalid }" :control-id="controlId" :label="label" :label-id="labelId"
    :hint="hint" :error="error" :appearance="appearance" :size="size" :required="required">
    <fieldset class="palm-ui-input-group__fieldset" :disabled="disabled" :aria-labelledby="labelId">
      <div class="palm-ui-input-group palm-ui-input-group--composed" :data-invalid="invalid || undefined"
        :data-disabled="disabled || undefined" :data-hide-dividers="!showDividers || undefined">
        <div v-if="$slots.start" class="palm-ui-input-group__segment palm-ui-input-group__segment--start">
          <slot name="start" v-bind="{ id, describedBy, invalid, required, disabled, readonly }" />
        </div>
        <slot v-bind="{ id, describedBy, invalid, required, disabled, readonly }" />
        <div v-if="$slots.end" class="palm-ui-input-group__segment palm-ui-input-group__segment--end">
          <slot name="end" v-bind="{ id, describedBy, invalid, required, disabled, readonly }" />
        </div>
      </div>
    </fieldset>
  </Field>
</template>
