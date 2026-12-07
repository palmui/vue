<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { IconCheck } from '@tabler/icons-vue'
import { Input } from '@palmui/vue-forms'
import type { FieldSize } from '@palmui/vue-forms'
import type { DataFiltersLabels, FilterField, FilterOption, FilterRule } from './types.js'

const props = defineProps<{
  field: Extract<FilterField, { type: 'select' | 'multi-select' | 'boolean' }>
  rule: FilterRule
  labels: DataFiltersLabels
  size: FieldSize
  locale: string
  disabled?: boolean | undefined
  activateSelected?: boolean | undefined
  revision: number
}>()
const emit = defineEmits<{ update: [rule: FilterRule, revision: number] }>()
const editorRevision = props.revision
const groupId = useId()
// Keep native radio grouping while opting out of the enclosing form.
const detachedFormId = `palm-ui-filter-options-${groupId}`
const query = shallowRef('')
const multiple = computed(() => props.field.type === 'multi-select')
const allOptions = computed<readonly FilterOption[]>(() => props.field.type === 'boolean'
  ? [{ label: props.labels.yes, value: 'true' }, { label: props.labels.no, value: 'false' }]
  : props.field.options)
const showTones = computed(() => allOptions.value.some(option => option.tone))
const searchable = computed(() => props.field.type !== 'boolean' && (props.field.searchable ?? allOptions.value.length > 6))
const options = computed(() => {
  const text = query.value.trim().toLocaleLowerCase(props.locale)
  return allOptions.value.filter(option => option.label.toLocaleLowerCase(props.locale).includes(text))
})
const selected = computed(() => Array.isArray(props.rule.value) ? props.rule.value : [])
function checked(option: FilterOption) {
  return multiple.value ? selected.value.includes(option.value) : props.rule.value === singleValue(option)
}
function singleValue(option: FilterOption) { return props.field.type === 'boolean' ? option.value === 'true' : option.value }
function change(option: FilterOption, active: boolean) {
  const value = multiple.value
    ? active ? [...selected.value, option.value] : selected.value.filter(value => value !== option.value)
    : singleValue(option)
  emit('update', { ...props.rule, value }, editorRevision)
}
function activate(option: FilterOption) {
  if (props.activateSelected && !multiple.value && checked(option)) change(option, true)
}
function keepFocusForLabel(event: MouseEvent) {
  // Let the native label click focus and activate the control after pointer down.
  if (event.button === 0 && !(event.target instanceof HTMLInputElement)) event.preventDefault()
}
</script>

<template>
  <Input v-if="searchable" v-model="query" type="search"
    :aria-label="labels.searchOptions" :placeholder="labels.searchOptions" autocomplete="off" :size="size" />
  <fieldset v-if="options.length" class="palm-ui-data-filters__options" :data-multiple="multiple || undefined">
    <legend class="palm-ui-data-filters__visually-hidden">{{ field.label }}</legend>
    <label v-for="option in options" :key="option.value" @mousedown="keepFocusForLabel">
      <input :type="multiple ? 'checkbox' : 'radio'" :name="multiple ? undefined : groupId" :form="detachedFormId"
        :checked="checked(option)" :disabled="disabled || option.disabled"
        @click="activate(option)" @change="change(option, ($event.target as HTMLInputElement).checked)" />
      <span v-if="showTones" aria-hidden="true"
        class="palm-ui-data-filters__option-dot" :class="option.tone && `palm-ui-tone--${option.tone}`" :data-toned="!!option.tone || undefined" />
      <span>{{ option.label }}</span>
      <IconCheck v-if="!multiple && checked(option)" class="palm-ui-data-filters__option-check" :size="16" aria-hidden="true" />
    </label>
  </fieldset>
  <p v-else class="palm-ui-data-filters__muted">{{ allOptions.length ? labels.noMatches : labels.noOptions }}</p>
</template>
