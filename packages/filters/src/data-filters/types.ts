import type { Component } from 'vue'
import type { FieldSize } from '@palmui/vue-forms'
import type { Tone } from '@palmui/vue-primitives'
import type { FilterField as CoreFilterField, FilterOption as CoreFilterOption, FilterOperator, FilterValue, FilterView, DataFiltersLabels } from '@palmui/filters'
export type { FilterCombinator, FilterOperator, FilterScalar, FilterValue, FilterRule, FilterExpression, FilterGroup, FilterNode, FilterView, DataFiltersLabels } from '@palmui/filters'
export type FilterField = CoreFilterField<Component, Tone>
export type FilterOption = CoreFilterOption<Tone>

export interface DataFiltersProps {
  fields: readonly FilterField[]
  variant?: 'conditions' | 'fields' | undefined
  applyMode?: 'instant' | 'apply' | undefined
  size?: FieldSize | undefined
  radius?: 'sm' | 'md' | 'full' | undefined
  tone?: Tone | undefined
  allowOr?: boolean | undefined
  allowGroups?: boolean | undefined
  responsive?: boolean | undefined
  disabled?: boolean | undefined
  loading?: boolean | undefined
  resultCount?: number | null | undefined
  maxChips?: number | undefined
  locale?: string | undefined
  views?: readonly FilterView[] | undefined
  labels?: Partial<DataFiltersLabels> | undefined
  operatorLabels?: Partial<Record<FilterOperator, string>> | undefined
}
export interface FilterValueSlot { field: FilterField; operator: FilterOperator; value: FilterValue; disabled: boolean; setValue: (value: FilterValue) => void }
