<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import { IconCheck } from '@tabler/icons-vue'
import { useFormReset } from '@palmui/vue-core'
import { selectedTimeSlot, timeSlotColumns, hasAvailableSlots } from '@palmui/booking'
import type { TimeSlot, TimeSlotsProps } from './booking.types.js'

const model = defineModel<string | null>({ default: null })
const {
  slots, label = 'Время записи', emptyLabel = 'Нет доступных слотов', unavailableLabel = 'Недоступно',
  variant = 'soft', layout = 'grid', columns = 3, disabled = false, required = false, name, form,
} = defineProps<TimeSlotsProps>()
defineSlots<{ slot?(props: { slot: TimeSlot; selected: boolean }): unknown }>()
const id = useId()
const field = useTemplateRef<HTMLFieldSetElement>('field')
const initial = model.value
const selected = computed(() => selectedTimeSlot(slots, model.value)?.id)
const count = computed(() => timeSlotColumns(columns))
const available = computed(() => hasAvailableSlots(slots))
const groupName = computed(() => name || `palm-ui-time-slots-${id}`)

function restoreChecks(): void {
  for (const input of field.value?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? []) {
    input.checked = input.value === selected.value
  }
}
function select(slot: TimeSlot): void {
  if (disabled || slot.disabled) return
  model.value = slot.id
  void nextTick(restoreChecks)
}
useFormReset(field, () => { model.value = initial; void nextTick(restoreChecks) }, () => form)
</script>

<template>
  <fieldset ref="field" class="palm-ui-time-slots" :disabled="disabled" :form="form" :data-layout="layout" :data-variant="variant"
    :style="{ '--palm-ui-time-slots-columns': count }">
    <legend>{{ label }}</legend>
    <div v-if="slots.length" class="palm-ui-time-slots__grid">
      <label v-for="slot in slots" :key="slot.id" class="palm-ui-time-slots__option">
        <input type="radio" :name="groupName" :form="form" :value="slot.id" :disabled="slot.disabled"
          :required="required && !slot.disabled" :checked="slot.id === selected" @change="select(slot)" />
        <span class="palm-ui-time-slots__card">
          <span class="palm-ui-time-slots__content">
            <slot name="slot" :slot="slot" :selected="slot.id === selected">
              <span>{{ slot.label }}</span>
              <small v-if="slot.description || slot.disabled">{{ slot.description ?? unavailableLabel }}</small>
            </slot>
          </span>
          <IconCheck class="palm-ui-time-slots__check" :size="16" aria-hidden="true" />
        </span>
      </label>
    </div>
    <p v-if="!available" class="palm-ui-time-slots__empty" role="status">{{ emptyLabel }}</p>
  </fieldset>
</template>
