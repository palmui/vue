<script setup lang="ts">
import { computed, shallowRef, useId, watch } from 'vue'
import { Input } from '@palmui/vue-forms'
import { NumberInput } from '@palmui/vue-forms'
import { CurrencyInput } from '@palmui/vue-forms'
import FilterCalendar from './FilterCalendar.vue'
import type { FilterCalendarSelection } from '@palmui/filters/calendar'
import { Select, type ModelValue } from '@palmui/vue-select'
import type { FieldSize } from '@palmui/vue-forms'
import type { DataFiltersLabels, FilterField, FilterRule, FilterValue, FilterValueSlot } from './types.js'
import { filterOperatorHasValue } from '@palmui/filters'

const { rule, field, labels, size, locale, disabled, revision } = defineProps<{
  rule: FilterRule; field: FilterField; labels: DataFiltersLabels;
  size: FieldSize; locale: string; disabled: boolean; revision: number;
}>()
const emit = defineEmits<{ update: [rule: FilterRule, revision: number]; cancel: [] }>()
const editorRevision = revision
const slots = defineSlots<{ value?(props: FilterValueSlot): unknown }>()
const hasValue = computed(() => filterOperatorHasValue(rule.operator))
const between = computed(() => rule.operator === 'between')
const valueControls = computed(() => between.value ? [labels.lower, labels.upper] : [labels.value])
const selectOptions = computed(() => field.type === 'select' || field.type === 'multi-select' ? [...field.options] : [])
const selectValue = computed<ModelValue>(() => {
  const { value } = rule
  if (typeof value === 'string' || typeof value === 'number') return value
  return value && typeof value !== 'boolean' ? [...value] : null
})
const parts = shallowRef<readonly (string | number | null)[]>([])
const invalidNumericParts = shallowRef<readonly boolean[]>([])
const hasInvalidNumericDraft = computed(() => invalidNumericParts.value.some(Boolean))
const invalidRange = computed(() => {
  const [lower, upper] = parts.value
  return between.value && typeof lower === 'number' && typeof upper === 'number' && lower > upper
})
const rangeErrorId = useId()
watch(() => rule, (next, previous) => {
  if (Array.isArray(next.value)) parts.value = next.value
  else if (next.id !== previous?.id || next.operator !== previous?.operator) parts.value = []
}, { immediate: true })
watch(() => field.type === 'currency' ? [field.type, field.currency, locale] : [field.type], () => {
  invalidNumericParts.value = []
})
const datePart = (index: number) => { const value = readPart(index); return typeof value === 'string' ? value : null }
const dateSelection = computed<FilterCalendarSelection>(() => between.value ? [datePart(0), datePart(1)] : datePart(0))

function setValue(value: FilterValue) { if (!disabled) emit('update', { ...rule, value }, editorRevision) }
function readPart(index: number) { return between.value ? parts.value[index] : rule.value }
function setPart(index: number, value: string | number | null) {
  if (!between.value) { setValue(value); return }
  const next = [parts.value[0] ?? null, parts.value[1] ?? null]
  next[index] = value
  parts.value = next
  const [lower, upper] = next
  setValue(lower != null && upper != null ? [lower, upper] : null)
}
function numberPart(index: number) { const value = readPart(index); return typeof value === 'number' ? value : null }
function readNumericValidity(index: number, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  const invalid = event.type === 'compositionstart' ||
    (event instanceof InputEvent && event.isComposing) || !event.target.validity.valid
  if (invalid === Boolean(invalidNumericParts.value[index])) return
  const next = [...invalidNumericParts.value]
  next[index] = invalid
  invalidNumericParts.value = next
}
function preventIncompleteSubmit(event: KeyboardEvent) {
  // Guard before NumberInput can commit its previous complete value on Enter.
  if (hasInvalidNumericDraft.value && !event.isComposing) event.preventDefault()
}
function setDateSelection(value: FilterCalendarSelection) {
  if (!between.value) { setValue(typeof value === 'string' ? value : null); return }
  const [start, end] = typeof value === 'string' || value === null ? [null, null] : value
  parts.value = [start, end]
  setValue(start && end ? [start, end] : null)
}
function cancelFromCalendar(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || !(event.target instanceof Element) ||
    event.target.closest('.sdp-calendar__jump')) return
  // Month and year navigation handles its own Escape. The editor owns dismissal from the calendar.
  event.preventDefault()
  event.stopPropagation()
  emit('cancel')
}
defineExpose({ hasInvalidNumericDraft })
</script>

<template>
  <div class="palm-ui-data-filters__rule-controls">
    <div v-if="hasValue" class="palm-ui-data-filters__values" :data-range="between && (field.type === 'number' || field.type === 'currency') || undefined">
      <slot v-if="slots.value" name="value" :field="field" :operator="rule.operator" :value="rule.value" :disabled="disabled" :set-value="setValue" />
      <Select v-else-if="field.type === 'select' || field.type === 'multi-select'"
        :model-value="selectValue" :options="field.loadOptions ?? selectOptions"
        :selected-options="selectOptions"
        :search-async="field.searchOptions" :search-async-always="!!field.searchOptions" :searchable="field.searchable ?? true"
        :multiple="field.type === 'multi-select'" :close-on-select="field.type !== 'multi-select'" :toggle-select="false" :clearable="false"
        :placeholder="labels.value" :aria-label="labels.value" :search-placeholder="labels.searchOptions" :no-options-text="labels.noOptions"
        :no-results-text="labels.noMatches" :loading-text="labels.loading" :select-all-text="labels.selectAll" :clear-aria-label="labels.clearSelection"
        :list-aria-label="labels.value" :size="size" :disabled="disabled" @update:model-value="setValue" />
      <Input v-else-if="field.type === 'text'" :model-value="typeof rule.value === 'string' ? rule.value : ''" autocomplete="off"
        :placeholder="labels.value" :aria-label="labels.value" :size="size" :disabled="disabled" @update:model-value="setValue" />
      <div v-else-if="field.type === 'date'" class="palm-ui-data-filters__calendar" @keydown.esc.capture="cancelFromCalendar">
        <FilterCalendar :key="rule.id" :mode="between ? 'range' : 'single'" :value="dateSelection" :size="size"
          :locale="locale" :disabled="disabled" @change="setDateSelection" />
      </div>
      <div v-else v-for="(label, index) in valueControls" :key="index" class="palm-ui-data-filters__numeric"
        @input="readNumericValidity(index, $event)" @compositionstart="readNumericValidity(index, $event)"
        @compositionend="readNumericValidity(index, $event)" @keydown.enter.capture="preventIncompleteSubmit">
        <span v-if="between">{{ label }}</span>
        <CurrencyInput v-if="field.type === 'currency'" :model-value="numberPart(index)" :currency="field.currency" :locale="locale"
          :aria-label="label" :aria-describedby="invalidRange || invalidNumericParts[index] ? rangeErrorId : undefined"
          :aria-invalid="invalidRange || invalidNumericParts[index] || undefined"
          placeholder="0" :size="size" :disabled="disabled" @update:model-value="setPart(index, $event)" />
        <NumberInput v-else :model-value="numberPart(index)" :aria-label="label" placeholder="0" :size="size" :disabled="disabled"
          :aria-describedby="invalidRange || invalidNumericParts[index] ? rangeErrorId : undefined"
          :aria-invalid="invalidRange || invalidNumericParts[index] || undefined"
          steppers="none" @update:model-value="setPart(index, $event ?? null)" />
      </div>
      <p v-if="invalidRange || hasInvalidNumericDraft" :id="rangeErrorId" class="palm-ui-data-filters__range-error" role="status">
        {{ hasInvalidNumericDraft ? labels.invalid : labels.invalidRange ?? labels.invalid }}
      </p>
    </div>
  </div>
</template>
