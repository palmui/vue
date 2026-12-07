<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { IconChevronDown } from '@tabler/icons-vue'
import { DropdownMenu, vDropdownMenu, type DropdownMenuItem } from '@palmui/vue-popover'
import { filterOperators, changeFilterRuleOperator } from '@palmui/filters'
import type { FilterField, FilterOperator, FilterRule } from './types.js'

const { field, rule, label, operators } = defineProps<{
  field: FilterField
  rule: FilterRule
  label: string
  operators: Record<FilterOperator, string>
}>()
const emit = defineEmits<{ update: [rule: FilterRule] }>()
const menu = useTemplateRef<InstanceType<typeof DropdownMenu>>('menu')
const available = computed(() => filterOperators(field))
const groups = computed(() => [{ id: 'operators', items: available.value.map(operator => ({
  id: operator, label: operators[operator], checked: operator === rule.operator,
})) }])
function select(item: DropdownMenuItem) {
  const operator = available.value.find(value => value === item.id)
  if (!operator) return
  const next = changeFilterRuleOperator(rule, field, operator)
  if (next !== rule) emit('update', next)
}
</script>

<template>
  <template v-if="available.length > 1">
    <button v-dropdown-menu="menu" type="button" class="palm-ui-data-filters__operator" :aria-label="`${label}: ${operators[rule.operator]}`">
      <span>{{ operators[rule.operator] }}</span><IconChevronDown :size="14" aria-hidden="true" />
    </button>
    <DropdownMenu ref="menu" :trigger="false" align="end" :groups="groups" :label="label" @select="select" />
  </template>
  <span v-else class="palm-ui-data-filters__operator">{{ operators[rule.operator] }}</span>
</template>
