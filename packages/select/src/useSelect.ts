import { getNestedValue, sameSelectValue, normalizeSelection, toggleSelection, toggleAllSelection, findNextEnabledIndex as nextEnabledIndex } from '@palmui/select'
import { computed, nextTick, onBeforeUnmount, shallowReactive, shallowRef, useId, watch, type Ref } from 'vue'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { useSelectData } from './useSelectData.js'
import { useSelectVirtual } from './useSelectVirtual.js'
import { useSelectScroll } from './useSelectScroll.js'
import type {
  ModelValue,
  NormalizedOption,
  SelectGroupDef,
  SelectIcon,
  SelectOptionItem,
  SelectProps,
  SelectValue,
  SyncSearchFn,
} from './types.js'

export function useSelect<T extends Record<string, unknown> = Record<string, unknown>>(
  props: SelectProps<T>,
  emit: {
    (e: 'update:modelValue', value: ModelValue): void
    (e: 'change', value: ModelValue): void
    (e: 'search', query: string): void
    (e: 'open'): void
    (e: 'close'): void
  },
  optionsListRef: Ref<HTMLElement | null>,
  searchInputRef: Ref<HTMLInputElement | null>,
  selectRef: Ref<HTMLElement | null>,
) {
  // ============================================
  // Reactive state
  // ============================================

  const isOpen = shallowRef(false)
  const searchQuery = shallowRef('')
  const highlightedIndex = shallowRef(-1)
  let searchDebounceTimer: ReturnType<typeof setTimeout> | undefined
  let typeahead = ''
  let typeaheadAt = 0
  const scrollTop = shallowRef(0)


  // SSR-stable auto-generated ID (Vue 3.5+)
  const autoId = `palm-ui-selectbox-${useId()}`

  // ============================================
  // Helpers: access nested fields by dot-path
  // ============================================

  // #6: arrays are not traversed — only plain objects
  // Shared field lookup lives in @palmui/select.

  // ============================================
  // Option normalization
  // ============================================

  const normalizeOption = (rawOption: T): NormalizedOption<T> => {
    const value = getNestedValue(rawOption, props.valueKey ?? 'value')
    const label = getNestedValue(rawOption, props.labelKey ?? 'label')
    const disabled = getNestedValue(rawOption, props.disabledKey ?? 'disabled') ?? false

    if (value === undefined || value === null) {
      console.warn('Select: option is missing its value field')
    }
    if (label === undefined || label === null) {
      console.warn('Select: option is missing its label field')
    }

    return {
      ...rawOption,
      disabled: Boolean(disabled),
      raw: rawOption,
    }
  }

  const getOptionValue = (option: SelectOptionItem<T>): SelectValue => {
    const v = getNestedValue(option, props.valueKey ?? 'value')
    return (v as SelectValue) ?? ''
  }

  const getOptionLabel = (option: SelectOptionItem<T>): string => {
    const l = getNestedValue(option, props.labelKey ?? 'label')
    return String(l ?? '')
  }

  const getOptionIcon = (option: SelectOptionItem<T>): SelectIcon | undefined => {
    if (!props.iconKey) return undefined
    return getNestedValue(option, props.iconKey) as SelectIcon | undefined
  }

  // ============================================
  // Options source detection
  // ============================================

  const data = useSelectData(props, () => isOpen.value && !props.disabled && !props.cascade && !props.groups?.length, searchQuery,
    option => (getNestedValue(option, props.valueKey ?? 'value') as SelectValue) ?? '')
  const { isLoading, isLoadingMore } = data

  // ============================================
  // Options computation (flat + groups)
  // ============================================

  const allOptions = computed<NormalizedOption<T>[]>(() => {
    if (props.groups && props.groups.length > 0) {
      return flattenGroups(props.groups)
    }

    return data.items.value.map((opt) => normalizeOption(opt))
  })

  // #2: typed group metadata via NormalizedOption
  const flattenGroups = (groups: SelectGroupDef[]): NormalizedOption<T>[] => {
    const result: NormalizedOption<T>[] = []
    for (const group of groups) {
      for (const rawOpt of group.options) {
        const normalized = normalizeOption(rawOpt as T)
        normalized.__group = group.label
        normalized.__groupIcon = group.icon
        result.push(normalized)
      }
    }
    return result
  }

  const groupBoundaries = computed(() => {
    if (!props.groups || props.groups.length === 0) return null

    const boundaries = new Map<string, { label: string; icon?: SelectIcon | undefined; startIndex: number }>()
    const opts = filteredOptions.value

    for (let i = 0; i < opts.length; i++) {
      const opt = opts[i]
      if (!opt) continue

      const groupLabel = opt.__group
      if (groupLabel && !boundaries.has(groupLabel)) {
        boundaries.set(groupLabel, {
          label: groupLabel,
          icon: opt.__groupIcon,
          startIndex: i,
        })
      }
    }

    return boundaries
  })

  // ============================================
  // Selection state
  // ============================================

  const selectedValues = computed<SelectValue[]>(() => normalizeSelection(props.modelValue))

  // O(1) lookup for selection checks
  const selectedValuesSet = computed(() => new Set(selectedValues.value))
  const optionsByValue = computed(() => new Map(allOptions.value.map(option => [getOptionValue(option), option])))

  // Closing resets the remote page before Vue applies the parent's v-model.
  // Batch both changes and keep only accepted records from the two pages.
  const selectedCache = shallowReactive(new Map<SelectValue, NormalizedOption<T>>())
  watch([optionsByValue, selectedValuesSet], ([options, values], [previous]) => {
    for (const value of selectedCache.keys()) if (!values.has(value)) selectedCache.delete(value)
    for (const value of values) {
      const option = options.get(value) ?? previous?.get(value)
      if (option) selectedCache.set(value, option)
    }
  }, { immediate: true })
  const suppliedByValue = computed(() => new Map((props.selectedOptions ?? []).map(normalizeOption).map(option => [getOptionValue(option), option])))
  const selectedOptions = computed<NormalizedOption<T>[]>(() => selectedValues.value
    .map(value => optionsByValue.value.get(value) ?? selectedCache.get(value) ?? suppliedByValue.value.get(value))
    .filter((option): option is NormalizedOption<T> => !!option))

  const hasSelection = computed(() => selectedValues.value.length > 0)

  // #9: allSelected checks filteredOptions (respects search)
  const allSelected = computed(() => {
    if (!props.multiple || filteredOptions.value.length === 0) return false
    const enabledFiltered = filteredOptions.value.filter((opt) => !opt.disabled)
    return (
      enabledFiltered.length > 0 &&
      enabledFiltered.every((opt) => selectedValuesSet.value.has(getOptionValue(opt)))
    )
  })

  // Async-safe: count from selectedValues (modelValue-derived),
  // not selectedOptions (depends on currently loaded allOptions)
  const displayText = computed(() => {
    if (selectedValues.value.length === 0) return props.placeholder ?? 'Выберите опцию'
    if (props.multiple) {
      const count = selectedValues.value.length
      return props.multipleText ? props.multipleText(count) : `${count} выбрано`
    }
    const first = selectedOptions.value[0]
    if (first) return getOptionLabel(first) || (props.placeholder ?? 'Выберите опцию')
    // Option not in current allOptions (async search replaced loadedRawOptions)
    return String(selectedValues.value[0] ?? '')
  })

  // ============================================
  // Search / filter
  // ============================================

  const defaultSearchFn: SyncSearchFn<T> = (
    query: string,
    options: SelectOptionItem<T>[],
  ): SelectOptionItem<T>[] => {
    const q = query.toLowerCase().trim()
    if (!q) return options
    return options.filter((option) => getOptionLabel(option).toLowerCase().includes(q))
  }

  const filteredOptions = computed<NormalizedOption<T>[]>(() => {
    if (data.remoteSearch.value && searchQuery.value) return allOptions.value
    if (!searchQuery.value || !props.searchable) return allOptions.value

    const source = allOptions.value
    if (!props.search) return defaultSearchFn(searchQuery.value, source) as NormalizedOption<T>[]
    // Custom search may reorder a copy, but cannot add options or bypass
    // disabled records. Keep canonical identity and one row per value.
    const allowed = new Set(source)
    const seen = new Set<SelectValue>()
    const result: NormalizedOption<T>[] = []
    for (const candidate of props.search(searchQuery.value, [...source])) {
      const option = candidate as NormalizedOption<T>
      if (!allowed.has(option)) continue
      const key = getOptionValue(option)
      if (seen.has(key)) continue
      seen.add(key)
      result.push(option)
    }
    return result
  })

  // ============================================
  // Virtual scroll
  // ============================================

  const emptyRow = computed(() => Boolean(props.nullable && !props.multiple && !searchQuery.value && !props.cascade))
  const { virtualEnabled, virtualScrollData, itemHeight } = useSelectVirtual(props, filteredOptions, optionsListRef, scrollTop, emptyRow)

  // ============================================
  // Pagination & async
  // ============================================

  const hasMoreData = data.hasMore
  const scrolling = useSelectScroll(optionsListRef, isOpen,
    () => hasMoreData.value && !isLoading.value && !isLoadingMore.value && !data.error.value,
    data.loadMore, scrollTop)
  function resetScroll() {
    scrollTop.value = 0
    if (optionsListRef.value) optionsListRef.value.scrollTop = 0
  }
  // A new remote request starts from the beginning. Local label/metadata
  // refreshes (including live location selectors) do not reset the window.
  watch(data.revision, () => {
    if (data.remote.value) resetScroll()
  }, { flush: 'sync' })

  // ============================================
  // IDs
  // ============================================

  const selectId = computed(() => props.id ?? autoId)
  const listboxId = computed(() => `${selectId.value}-listbox`)
  const activeOptionId = computed(() => {
    const option = filteredOptions.value[highlightedIndex.value]
    return isOpen.value && option && !option.disabled ? `${selectId.value}-option-${highlightedIndex.value}` : undefined
  })

  // ============================================
  // Dropdown toggle
  // ============================================

  // Focus recovery belongs to the popup lifetime that requested it.
  let focusRevision = 0
  watch(isOpen, () => { focusRevision++ }, { flush: 'sync' })
  const captureFocus = () => {
    const host = selectRef.value
    const previous = host ? activeElementInTree(host) : null
    return (revision: number, target: HTMLElement | null | undefined) => {
      if (!host || selectRef.value !== host || props.disabled || revision !== focusRevision ||
        !canRestoreFocus(host, previous ?? undefined)) return false
      target?.focus({ preventScroll: true })
      return true
    }
  }

  const toggleDropdown = async () => {
    if (props.disabled) return

    const restoreFocus = captureFocus()
    const willOpen = !isOpen.value
    if (willOpen) searchQuery.value = ''
    isOpen.value = willOpen
    const revision = focusRevision

    if (willOpen) {
      emit('open')
      if (revision !== focusRevision) return
      searchQuery.value = ''
      highlightedIndex.value = -1
      scrollTop.value = 0

      await nextTick()

      // #1: scroll listener managed by watcher — only focus here
      if (props.searchable && isOpen.value) restoreFocus(revision, searchInputRef.value)
    } else {
      emit('close')
    }
  }

  // ============================================
  // Selection actions
  // ============================================

  const selectOption = (option: SelectOptionItem<T>) => {
    if (props.disabled || option.disabled) return

    const restoreFocus = captureFocus()
    const revision = focusRevision
    const optionValue = getOptionValue(option)

    if (props.multiple) {
      const values = toggleSelection(props.modelValue, optionValue, true)
      emit('update:modelValue', values)
      emit('change', values)

      // Multi: stay open by default, close only if explicitly requested
      if (props.closeOnSelect !== true) return
    } else {
      const value = toggleSelection(props.modelValue, optionValue, false, props.toggleSelect !== false)
      emit('update:modelValue', value)
      emit('change', value)
    }

    // Single: close by default, stay open only if explicitly prevented
    if (props.closeOnSelect !== false && isOpen.value && revision === focusRevision) {
      isOpen.value = false
      const closedRevision = focusRevision
      emit('close')
      void nextTick(() => restoreFocus(closedRevision, selectRef.value?.querySelector<HTMLElement>('.palm-ui-selectbox-hitbox')))
    }
  }

  // #9: selectAll operates on filteredOptions (respects search)
  const selectAll = () => {
    if (props.disabled || !props.multiple) return

    const enabledFiltered = filteredOptions.value.filter((opt) => !opt.disabled)
    const filteredValues = enabledFiltered.map((opt) => getOptionValue(opt))

    const values = toggleAllSelection(props.modelValue, filteredValues)
    emit('update:modelValue', values)
    emit('change', values)
  }

  const removeOption = (option: SelectOptionItem<T>, event: Event) => {
    event.stopPropagation()
    if (props.disabled || !props.multiple) return

    const optionValue = getOptionValue(option)
    const values = selectedValues.value.filter(v => !sameSelectValue(v, optionValue))
    emit('update:modelValue', values)
    emit('change', values)
  }

  const clearSelection = (event: Event) => {
    event.stopPropagation()
    if (props.disabled) return
    emit('update:modelValue', props.multiple ? [] : null)
    emit('change', props.multiple ? [] : null)
  }

  const isSelected = (option: SelectOptionItem<T>) => {
    return selectedValuesSet.value.has(getOptionValue(option))
  }

  // ============================================
  // Keyboard navigation
  // ============================================

  // #8: skip disabled options during keyboard navigation
  const findNextEnabledIndex = (from: number, direction: 1 | -1) => nextEnabledIndex(filteredOptions.value, from, direction)

  const handleKeyDown = (event: KeyboardEvent) => {
    if (props.disabled) return
    if (!isOpen.value) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        void toggleDropdown()
      }
      return
    }

    switch (event.key) {
      case 'Escape': {
        event.preventDefault()
        const restoreFocus = captureFocus()
        isOpen.value = false
        const revision = focusRevision
        emit('close')
        restoreFocus(revision, selectRef.value?.querySelector<HTMLElement>('.palm-ui-selectbox-hitbox'))
        break
      }

      case 'ArrowDown': {
        event.preventDefault()
        const nextIdx = findNextEnabledIndex(highlightedIndex.value, 1)
        if (nextIdx !== highlightedIndex.value) {
          highlightedIndex.value = nextIdx
          void scrollToHighlighted()
        }
        break
      }

      case 'ArrowUp': {
        event.preventDefault()
        const previous = findNextEnabledIndex(highlightedIndex.value, -1)
        // The shared helper stops at the first enabled option. The empty
        // row precedes it even if the source starts with disabled records.
        const prevIdx = emptyRow.value && previous === highlightedIndex.value ? -1 : previous
        if (prevIdx !== highlightedIndex.value) {
          highlightedIndex.value = prevIdx
          void scrollToHighlighted()
        }
        break
      }

      case 'Home':
        event.preventDefault()
        highlightedIndex.value = emptyRow.value ? -1 : findNextEnabledIndex(-1, 1)
        void scrollToHighlighted()
        break
      case 'PageDown':
      case 'PageUp':
        event.preventDefault()
        scrolling.page(event.key === 'PageDown' ? 1 : -1)
        break
      case 'End':
        event.preventDefault()
        highlightedIndex.value = findNextEnabledIndex(filteredOptions.value.length, -1)
        void scrollToHighlighted()
        break
      default:
        if (!props.searchable && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const now = Date.now()
          typeahead = now - typeaheadAt > 700 ? event.key : typeahead + event.key
          typeaheadAt = now
          const query = typeahead.toLocaleLowerCase()
          const options = filteredOptions.value
          for (let step = 0; step < options.length; step++) {
            const index = (Math.max(0, highlightedIndex.value) + step) % options.length
            const option = options[index]!
            if (!option.disabled && getOptionLabel(option).toLocaleLowerCase().startsWith(query)) { highlightedIndex.value = index; void scrollToHighlighted(); break }
          }
        }
    }
  }

  const scrollToHighlighted = async () => {
    await nextTick()
    const list = optionsListRef.value
    if (!list) return
    if (emptyRow.value && highlightedIndex.value < 0) {
      list.scrollTop = 0
      return
    }

    const rowHeight = itemHeight.value

    if (virtualEnabled.value) {
      const targetScrollTop = Math.max(0, (highlightedIndex.value + (emptyRow.value ? 1 : 0)) * rowHeight)
      const style = list.ownerDocument.defaultView?.getComputedStyle(list)
      const padding = (Number.parseFloat(style?.paddingTop ?? '') || 0) + (Number.parseFloat(style?.paddingBottom ?? '') || 0)
      const containerHeight = Math.max(0, list.clientHeight - padding)

      if (targetScrollTop < list.scrollTop) {
        list.scrollTop = targetScrollTop
      } else if (targetScrollTop + rowHeight > list.scrollTop + containerHeight) {
        list.scrollTop = targetScrollTop + rowHeight - containerHeight
      }
    } else {
      const highlighted = list.querySelector<HTMLElement>(`[data-option-index="${highlightedIndex.value}"]`)
      if (!highlighted) return

      const listRect = list.getBoundingClientRect()
      const itemRect = highlighted.getBoundingClientRect()

      if (itemRect.bottom > listRect.bottom) {
        list.scrollTop += itemRect.bottom - listRect.bottom
      } else if (itemRect.top < listRect.top) {
        list.scrollTop -= listRect.top - itemRect.top
      }
    }
  }

  // ============================================
  // Watchers
  // ============================================

  watch(isOpen, (val) => {
    if (!val) {
      typeahead = ''
      typeaheadAt = 0
      // Cancel pending debounce to avoid stale async search after close
      if (searchDebounceTimer !== undefined) clearTimeout(searchDebounceTimer)
      highlightedIndex.value = -1
      searchQuery.value = ''
      scrollTop.value = 0
    }
  })


  watch(searchQuery, (val) => {
    highlightedIndex.value = -1
    // Skip search when dropdown is closed (e.g. searchQuery reset on close)
    if (isOpen.value) {
      if (searchDebounceTimer !== undefined) clearTimeout(searchDebounceTimer)
      searchDebounceTimer = setTimeout(() => emit('search', val), Math.max(0, props.debounceMs ?? 300))
    }
    resetScroll()
  })

  // A replacement page or changed options must never leave Enter targeting
  // another value at the same numerical index. Keep a still-enabled value
  // by identity, otherwise clear the highlight.
  watch(filteredOptions, (opts, previous) => {
    const index = highlightedIndex.value
    const old = previous[index]
    const keepScroll = previous.length > 0 && previous.every((option, i) => {
      const current = opts[i]
      return current !== undefined && sameSelectValue(getOptionValue(option), getOptionValue(current))
    })
    if (!keepScroll) resetScroll()
    if (!old) { highlightedIndex.value = -1; return }
    const value = getOptionValue(old)
    const next = opts.findIndex(option => !option.disabled && sameSelectValue(getOptionValue(option), value))
    highlightedIndex.value = next
    if (next >= 0 && (!keepScroll || next !== index) && isOpen.value) void scrollToHighlighted()
  }, { flush: 'sync' })

  // ============================================
  // Cleanup
  // ============================================

  onBeforeUnmount(() => {
    if (searchDebounceTimer !== undefined) clearTimeout(searchDebounceTimer)
  })

  return {
    isOpen,
    searchQuery,
    highlightedIndex,
    isLoading,
    isLoadingMore,

    allOptions,
    filteredOptions,
    selectedOptions,
    selectedValues,
    groupBoundaries,

    hasSelection,
    allSelected,
    displayText,
    hasMoreData,
    loadError: data.error,
    retry: data.retry,

    selectId,
    listboxId,
    activeOptionId,

    captureFocus,
    getFocusRevision: () => focusRevision,
    toggleDropdown,
    selectOption,
    selectAll,
    removeOption,
    clearSelection,
    isSelected,
    getOptionValue,
    getOptionLabel,
    getOptionIcon,
    handleKeyDown,

    emptyRow,
    virtualEnabled,
    virtualScrollData,
    itemHeight,
    scrollToHighlighted,
  }
}
