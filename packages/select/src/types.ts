import type { Component } from 'vue'
type Appearance = 'subtle' | 'filled' | 'transparent' | 'transparent-strong' | 'borderless' | 'borderless-raised'
type FieldSize = 'sm' | 'md' | 'lg'
import type { SelectValue, ModelValue, SelectLoadContext, AsyncResult, AsyncOptionsFn } from '@palmui/select'
export type { SelectValue, ModelValue, SelectLoadContext, AsyncResult, AsyncOptionsFn } from '@palmui/select'

// ============================================
// Value types
// ============================================



// ============================================
// Icon: Vue component or raw SVG string
// ============================================

export type SelectIcon = Component | string

// ============================================
// Option
// ============================================

export interface SelectOptionItem<T = Record<string, unknown>> {
  disabled?: boolean | undefined
  raw: T
  [key: string]: unknown
}

/** Internal option type with group metadata attached during flattenGroups */
export type NormalizedOption<T = Record<string, unknown>> = SelectOptionItem<T> & {
  __group?: string | undefined
  __groupIcon?: SelectIcon | undefined
}

// ============================================
// Group
// ============================================

export interface SelectGroupDef {
  label: string
  icon?: SelectIcon | undefined
  options: Record<string, unknown>[]
}

// ============================================
// Cascade
// ============================================

export interface CascadeOptionDef {
  label: string
  value: SelectValue
  icon?: SelectIcon | undefined
  disabled?: boolean | undefined
  children?: CascadeOptionDef[] | undefined
  [key: string]: unknown
}

export type CascadePathDisplay = 'auto' | 'full' | 'last'

export interface CascadeConfig {
  /** Allow selecting non-leaf nodes */
  selectAnyLevel?: boolean | undefined
  /** Path display mode in trigger: 'auto' (full if fits, else last), 'full', 'last' */
  pathDisplay?: CascadePathDisplay | undefined
  /** Separator string between path segments */
  pathSeparator?: string | undefined
}

export type ResolvedCascadeConfig = { [K in keyof Required<CascadeConfig>]: NonNullable<CascadeConfig[K]> }
export const CASCADE_DEFAULTS: ResolvedCascadeConfig = {
  selectAnyLevel: false,
  pathDisplay: 'auto',
  pathSeparator: ' → ',
}

// ============================================
// Async support
// ============================================

export type OptionsSource<T> = T[] | AsyncOptionsFn<T>

/** Return a filtered or ranked subset of the supplied options; foreign and duplicate rows are ignored. */
export type SyncSearchFn<T = Record<string, unknown>> = (
  query: string,
  options: SelectOptionItem<T>[],
) => SelectOptionItem<T>[]

export type AsyncSearchFn<T = Record<string, unknown>> = (
  query: string,
  context?: SelectLoadContext | undefined,
) => Promise<AsyncResult<T>>

// ============================================
// Props
// ============================================

export interface SelectProps<T = Record<string, unknown>> {
  variant?: 'default' | 'typeahead' | undefined
  required?: boolean | undefined
  nullable?: boolean | undefined
  alignItemWithTrigger?: boolean | undefined
  dir?: 'ltr' | 'rtl' | undefined
  modelValue?: ModelValue | undefined
  options?: OptionsSource<T> | undefined
  /** Labels/metadata for initial selected IDs absent from the current page. */
  selectedOptions?: T[] | undefined
  groups?: SelectGroupDef[] | undefined
  labelKey?: string | undefined
  valueKey?: string | undefined
  iconKey?: string | undefined
  disabledKey?: string | undefined
  /** Search textbox in the default view. The `typeahead` variant always uses keyboard prefix matching. */
  searchable?: boolean | undefined
  search?: SyncSearchFn<T> | undefined
  searchAsync?: AsyncSearchFn<T> | undefined
  searchAsyncAlways?: boolean | undefined
  placeholder?: string | undefined
  multiple?: boolean | undefined
  cascade?: boolean | undefined
  cascadeOptions?: CascadeOptionDef[] | undefined
  cascadeConfig?: CascadeConfig | undefined
  cascadeBackText?: string | undefined
  cascadeSelectText?: string | undefined
  clearable?: boolean | undefined
  disabled?: boolean | undefined
  error?: boolean | undefined
  size?: FieldSize | undefined
  appearance?: Appearance | undefined
  name?: string | undefined
  form?: string | undefined
  noOptionsText?: string | undefined
  noResultsText?: string | undefined
  selectAllText?: string | undefined
  showSelectAll?: boolean | undefined
  loadingText?: string | undefined
  loadErrorText?: string | undefined
  retryText?: string | undefined
  scrollToLoadText?: string | undefined
  closeOnSelect?: boolean | undefined
  debounceMs?: number | undefined
  label?: string | undefined
  id?: string | undefined
  virtual?: boolean | undefined
  virtualItemHeight?: number | undefined
  virtualBuffer?: number | undefined
  /** Format function for multiple selection display text. Default: count => `${count} выбрано` */
  multipleText?: ((count: number) => string) | undefined
  /** Placeholder for search input inside dropdown */
  searchPlaceholder?: string | undefined
  /** Aria-label for the clear button */
  clearAriaLabel?: string | undefined
  /** Aria-label for the options listbox */
  listAriaLabel?: string | undefined
  /** Aria-label template for tag remove button. Receives option label. */
  removeAriaLabel?: ((label: string) => string) | undefined
  /** Max visible tag rows. Hidden values are counted inside the last visible tag. */
  maxTagRows?: number | undefined
  /** Allow deselecting the selected option (single mode). Default: true. */
  toggleSelect?: boolean | undefined
}

// ============================================
// Emits (reference — each component defines its own emit shape)
// ============================================

// 'update:modelValue' | 'change' | 'search' | 'open' | 'close'

// ============================================
// Slot scope types
// ============================================

export interface OptionSlotScope<T = Record<string, unknown>> {
  option: SelectOptionItem<T>
  isSelected: boolean
  isHighlighted: boolean
  index: number
}

export interface TagSlotScope<T = Record<string, unknown>> {
  option: SelectOptionItem<T>
  remove: (e: Event) => void
  disabled: boolean
  clearable: boolean
}

export interface SelectionSlotScope<T = Record<string, unknown>> {
  option: SelectOptionItem<T> | undefined
  displayText: string
  hasSelection: boolean
}

export interface GroupLabelSlotScope {
  group: SelectGroupDef
}

export interface CascadeOptionSlotScope {
  option: CascadeOptionDef
  isActive: boolean
  isExpanded: boolean
  hasChildren: boolean
  depth: number
}

export interface CascadePathSlotScope {
  path: CascadeOptionDef[]
  displayText: string
}

export interface EmptySlotScope {
  searchQuery: string
}

export interface SelectSlots<T = Record<string, unknown>> {
  'tag-prefix'(props: TagSlotScope<T>): unknown
  'tag-suffix'(props: TagSlotScope<T>): unknown
  'option-prefix'(props: OptionSlotScope<T> & { isMultiple: boolean }): unknown
  'option-suffix'(props: OptionSlotScope<T> & { isMultiple: boolean }): unknown
  trigger(props: { displayText: string; hasSelection: boolean; isOpen: boolean; toggle: () => Promise<void> }): unknown
  selection(props: SelectionSlotScope<T>): unknown
  tag(props: TagSlotScope<T>): unknown
  option(props: OptionSlotScope<T> & { isMultiple: boolean }): unknown
  'prefix-icon'(): unknown
  'clear-icon'(props: { clear: (event?: Event) => void; hasSelection: boolean; disabled: boolean }): unknown
  'chevron-icon'(props: { isOpen: boolean }): unknown
  'cascade-option'(props: CascadeOptionSlotScope): unknown
  'cascade-path'(props: CascadePathSlotScope): unknown
  'group-label'(props: { group: { label: string; icon?: SelectIcon | undefined } }): unknown
  'select-all'(props: { allSelected: boolean; selectAllText: string }): unknown
  'search-input'(props: { searchQuery: string; updateSearch: (value: string) => void }): unknown
  'no-options'(props: EmptySlotScope): unknown
  'no-results'(props: EmptySlotScope): unknown
  empty(props: EmptySlotScope): unknown
  loading(): unknown
  'loading-more'(): unknown
  header(): unknown
  footer(): unknown
}
