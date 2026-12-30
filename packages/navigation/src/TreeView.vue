<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconCheck, IconChevronRight, IconFile, IconFolder, IconFolderOpen, IconMinus } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { SearchInput } from '@palmui/vue-forms'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { createTreeLoader, filterTree, createTreeCheckIndex, visibleTreeRows, treeElementInViewport, type TreeRow as NavigationTreeRow } from '@palmui/navigation'
import type { TreeNode, TreeViewLabels, TreeViewProps } from './tree-view.types.js'
import { useVirtualTreeRows } from './useVirtualTreeRows.js'

type TreeRow = NavigationTreeRow<TreeNode>

const { items, label = 'Дерево', selectionMode = 'single', searchable = false, defaultExpandedKeys = [],
  defaultSelectedKeys = [], defaultCheckedKeys = [], loadChildren, labels, virtual } = defineProps<TreeViewProps>()
const expandedModel = defineModel<readonly string[] | undefined>('expandedKeys')
const selectedModel = defineModel<readonly string[] | undefined>('selectedKeys')
const checkedModel = defineModel<readonly string[] | undefined>('checkedKeys')
const emit = defineEmits<{ activate: [node: TreeNode]; 'load-error': [node: TreeNode, error: unknown] }>()
const slots = defineSlots<{
  icon?(context: { node: TreeNode; expanded: boolean }): unknown
  label?(context: { node: TreeNode; selected: boolean }): unknown
  'row-actions'?(context: { node: TreeNode; expanded: boolean; selected: boolean }): unknown
  empty?(context: { query: string }): unknown
}>()

const defaults: TreeViewLabels = {
  search: 'Поиск по дереву', empty: 'В дереве пока ничего нет', noResults: 'Ничего не найдено',
  loading: 'Загрузка элементов', loadError: 'Не удалось загрузить элементы', retry: 'Повторить',
}
const copy = computed(() => ({ ...defaults, ...labels }))
const id = useId()
const tree = useTemplateRef<HTMLDivElement>('tree')
const localExpanded = shallowRef(defaultExpandedKeys)
const localSelected = shallowRef(defaultSelectedKeys)
const localChecked = shallowRef(defaultCheckedKeys)
const query = shallowRef('')
const focused = shallowRef<string>()
const filter = computed(() => searchable ? query.value.trim().toLocaleLowerCase() : '')
const opened = computed(() => new Set(expandedModel.value ?? localExpanded.value))
const checked = computed(() => new Set(checkedModel.value ?? localChecked.value))
const loadRevision = shallowRef(0)
const loadedForCheck = new Set<TreeNode>()
function createLoader() {
  return createTreeLoader<TreeNode>({
    nodes: items,
    children: node => node.children,
    loadChildren,
    onChange(node, state) {
      // The loader commits its cache before notifying the adapter. Increment
      // the revision so computed rows, leaves and loading state see it.
      if (state === 'loaded' && selectionMode === 'check') loadedForCheck.add(node)
      loadRevision.value++
    },
    onError(node, error) { emit('load-error', node, error) },
  })
}
let loader = createLoader()
const selected = computed(() => {
  const keys = selectedModel.value ?? localSelected.value
  if (selectionMode !== 'single') return new Set(keys)
  // Use the independent loader's registered topology, not visible rows.
  // Pending controlled keys may become known after a lazy load.
  void loadRevision.value
  const key = keys.find(key => loader.has(key))
  return new Set(key === undefined ? [] : [key])
})
function childrenFor(node: TreeNode) {
  void loadRevision.value
  return loader.children(node)
}
function loadState(node: TreeNode) {
  void loadRevision.value
  return loader.state(node)
}
const matches = computed(() => filter.value ? filterTree(items, filter.value, childrenFor) : null)
const rows = computed(() => visibleTreeRows(items, childrenFor, opened.value, matches.value))
const enabled = computed(() => rows.value.filter(row => !row.node.disabled))
const enabledIndices = computed(() => new Map(enabled.value.map((row, index) => [row.node.id, index])))
const firstChildren = computed(() => {
  const children = new Map<string, TreeRow>()
  for (const row of enabled.value) if (row.parent !== null && !children.has(row.parent)) children.set(row.parent, row)
  return children
})
const tabStop = computed(() => focused.value !== undefined && enabledIndices.value.has(focused.value) ? focused.value
  : enabled.value.find(row => selected.value.has(row.node.id) || checked.value.has(row.node.id))?.node.id
  ?? enabled.value[0]?.node.id)
const checkIndex = computed(() => selectionMode === 'check' ? createTreeCheckIndex(items, childrenFor) : undefined)
const checkStates = computed(() => checkIndex.value?.getStates(checked.value))
const virtualHeight = computed(() => virtual && Number.isFinite(virtual.height) && virtual.height > 0 ? virtual.height : undefined)
const activeRow = shallowRef<string>()
const { rendered, totalHeight, observeRow, readViewport, reveal } = useVirtualTreeRows(tree, rows, virtualHeight, tabStop, activeRow, loadState)

// Escape UTF-16 code units, including hyphens and percent signs, so row keys
// cannot collide with label/description suffixes or lose lone surrogates.
function rowId(key: string) {
  const encoded = key.replace(/\W/g, unit => '%' + unit.charCodeAt(0).toString(16).padStart(4, '0'))
  return `${id}-tree-${encoded}`
}
const labelId = (key: string) => `${rowId(key)}-label`
const descriptionId = (key: string) => `${rowId(key)}-description`
function updateChecked(next: Set<string>) {
  localChecked.value = [...next]
  checkedModel.value = localChecked.value
}
// Concurrent loads may finish before a controlled parent's prop update reaches
// this component. Reconcile all loaded branches against one current selection.
watch(loadRevision, () => {
  if (!loadedForCheck.size) return
  const branches = [...loadedForCheck]
  loadedForCheck.clear()
  if (selectionMode !== 'check') return
  const next = new Set(checked.value)
  let changed = false
  for (const node of branches) {
    if (!next.has(node.id) || !childrenFor(node)?.length) continue
    next.delete(node.id)
    for (const key of checkIndex.value?.getLeaves(node.id) ?? []) next.add(key)
    changed = true
  }
  if (changed) updateChecked(next)
})
function fetchChildren(node: TreeNode) {
  return loader.load(node)
}
watch([() => items, () => loadChildren], () => {
  // Construct before disposing the current loader, so malformed replacement
  // data cannot partially mutate the existing cache.
  const next = createLoader()
  loader.destroy()
  loadedForCheck.clear()
  loader = next
  loadRevision.value++
}, { flush: 'sync' })
onScopeDispose(() => { loadedForCheck.clear(); loader.destroy() })
onMounted(() => {
  watch(rows, visible => {
    if (filter.value) return
    for (const row of visible) {
      if (row.expanded && loadState(row.node) === 'idle') void fetchChildren(row.node)
    }
  }, { immediate: true, flush: 'post' })
})

function checkedState(node: TreeNode) {
  const state = checkStates.value?.get(node.id)
  return state === 'mixed' ? state : state === 'true'
}
function setExpanded(row: TreeRow, value: boolean) {
  if (!row.branch || matches.value || row.node.disabled) return
  const next = new Set(opened.value)
  if (value) next.add(row.node.id)
  else next.delete(row.node.id)
  localExpanded.value = [...next]
  expandedModel.value = localExpanded.value
}
function select(row: TreeRow) {
  if (selectionMode === 'check') {
    const leaves = checkIndex.value?.getLeaves(row.node.id) ?? []
    if (!leaves.length) return
    const next = new Set(checked.value)
    const remove = checkedState(row.node) === true
    for (const key of leaves) {
      if (remove) next.delete(key)
      else next.add(key)
    }
    updateChecked(next)
  } else if (selectionMode !== 'none') {
    const key = row.node.id
    if (selectionMode === 'single' && selected.value.size === 1 && selected.value.has(key)) return
    const next = selectionMode === 'single' ? new Set([key]) : new Set(selected.value)
    if (selectionMode === 'multiple') {
      if (next.has(key)) next.delete(key)
      else next.add(key)
    }
    localSelected.value = [...next]
    selectedModel.value = localSelected.value
  }
}
function focusRow(key?: string) {
  const host = tree.value
  if (key === undefined || !host || !enabledIndices.value.has(key)) return
  focused.value = key
  const focus = () => (host.getRootNode() as Partial<Document | ShadowRoot>).getElementById?.(rowId(key))?.focus()
  if (!virtualHeight.value) { focus(); return }
  const previous = activeElementInTree(host)
  reveal(key)
  void nextTick(() => {
    if (tree.value === host && focused.value === key && enabledIndices.value.has(key)
      && canRestoreFocus(host, previous ?? undefined)) focus()
  })
}
function trackActiveRow(event: FocusEvent) {
  const target = event.type === 'focusout' ? event.relatedTarget : event.target
  const row = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tree-key]')
  activeRow.value = row && tree.value?.contains(row) ? row.dataset.treeKey : undefined
}
watch(rows, async (visible, previous, onCleanup) => {
  const host = tree.value
  const key = activeRow.value
  if (!host || key === undefined) return
  const previousFocus = activeElementInTree(host)
  if (!previousFocus || !host.contains(previousFocus)) return
  const parents = new Map(previous.map(row => [row.node.id, row.parent]))
  if (!parents.has(key)) return
  const topologyChanged = visible.length !== previous.length || visible.some((row, i) => row.node.id !== previous[i]?.node.id)
  const staticFocusWasVisible = !virtualHeight.value && topologyChanged
    && previousFocus.getAttribute('role') === 'treeitem' && treeElementInViewport(previousFocus)
  let cancelled = false
  onCleanup(() => { cancelled = true })
  await nextTick()
  if (cancelled || tree.value !== host || !canRestoreFocus(host, previousFocus)) return
  const enabledKeys = enabledIndices.value
  if (enabledKeys.has(key)) {
    // The row may survive while its focused retry button or slotted action
    // disappears. Preserve a surviving control; otherwise focus its own row.
    if (previousFocus.isConnected && host.contains(previousFocus)
      && previousFocus.getClientRects().length && !previousFocus.matches(':disabled')
      && !previousFocus.closest('[hidden],[inert]')) {
      if (staticFocusWasVisible && activeElementInTree(host) === previousFocus && !treeElementInViewport(previousFocus)) {
        previousFocus.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      return
    }
    focusRow(key)
    return
  }
  let parent = parents.get(key)
  while (parent != null && !enabledKeys.has(parent)) parent = parents.get(parent)
  focusRow(parent ?? tabStop.value)
})
function clickExpander(row: TreeRow) {
  if (row.node.disabled) return
  focusRow(row.node.id)
  setExpanded(row, !row.expanded)
}
function clickRow(row: TreeRow) {
  if (row.node.disabled) return
  focusRow(row.node.id)
  if (selectionMode === 'none' && row.branch) setExpanded(row, !row.expanded)
  else select(row)
  emit('activate', row.node)
}
function onKeydown(event: KeyboardEvent, row: TreeRow) {
  if (row.node.disabled || event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey || event.isComposing || event.defaultPrevented) return
  const rows = enabled.value
  const index = enabledIndices.value.get(row.node.id)
  if (index === undefined) return
  const rtl = tree.value?.ownerDocument.defaultView?.getComputedStyle(tree.value).direction === 'rtl'
  const expandKey = rtl ? 'ArrowLeft' : 'ArrowRight'
  const collapseKey = rtl ? 'ArrowRight' : 'ArrowLeft'
  switch (event.key) {
    case 'ArrowDown': focusRow(rows[index + 1]?.node.id); break
    case 'ArrowUp': focusRow(rows[index - 1]?.node.id); break
    case 'Home': focusRow(rows[0]?.node.id); break
    case 'End': focusRow(rows.at(-1)?.node.id); break
    case expandKey:
      if (!row.expanded) setExpanded(row, true)
      else if (loadState(row.node) === 'error') void fetchChildren(row.node)
      else focusRow(firstChildren.value.get(row.node.id)?.node.id)
      break
    case collapseKey:
      if (row.expanded && !matches.value) setExpanded(row, false)
      else focusRow(row.parent ?? undefined)
      break
    case ' ': select(row); break
    case 'Enter': clickRow(row); break
    default: return
  }
  event.preventDefault()
}
function retry(node: TreeNode) {
  focusRow(node.id)
  void fetchChildren(node)
}
</script>

<template>
  <div class="palm-ui-tree">
    <SearchInput v-if="searchable" v-model="query" :label="copy.search" :placeholder="copy.search" :clear-label="copy.clearSearch"
      :aria-controls="id" size="sm" @keydown.down.prevent="focusRow(tabStop)" />
    <div :id="id" ref="tree" class="palm-ui-tree__list" role="tree" :aria-label="label"
      :data-virtual="Boolean(virtualHeight) || undefined" :style="virtualHeight ? { maxBlockSize: `${virtualHeight}px` } : undefined"
      @scroll.passive="readViewport" @focusin="trackActiveRow" @focusout="trackActiveRow"
      :aria-multiselectable="selectionMode === 'multiple' || selectionMode === 'check' || undefined">
      <div v-if="rows.length" class="palm-ui-tree__window" role="presentation"
        :style="virtualHeight ? { blockSize: `${totalHeight}px` } : undefined">
        <div v-for="{ row, offset } in rendered" :key="row.node.id" role="presentation" class="palm-ui-tree__item"
          :data-tree-key="row.node.id" :style="virtualHeight ? { insetBlockStart: `${offset}px` } : undefined"
          :ref="element => observeRow(row.node.id, element as HTMLElement | null)">
          <div :id="rowId(row.node.id)" class="palm-ui-tree__row" role="treeitem" :style="{ '--palm-ui-tree-depth': row.level - 1 }"
            :tabindex="tabStop === row.node.id ? 0 : -1" :aria-labelledby="labelId(row.node.id)"
            :aria-describedby="row.node.description ? descriptionId(row.node.id) : undefined"
            :aria-disabled="row.node.disabled || undefined" :aria-busy="loadState(row.node) === 'loading' || undefined"
            :aria-level="row.level" :aria-posinset="row.position" :aria-setsize="row.siblingCount"
            :aria-expanded="row.branch ? row.expanded : undefined"
            :aria-selected="selectionMode === 'single' || selectionMode === 'multiple' ? selected.has(row.node.id) : undefined"
            :aria-checked="selectionMode === 'check' ? checkedState(row.node) : undefined"
            @focus="focused = row.node.id" @click="!$event.defaultPrevented && clickRow(row)" @keydown="onKeydown($event, row)">
            <span v-if="row.branch" class="palm-ui-tree__expander" aria-hidden="true"
              @click.stop="!$event.defaultPrevented && clickExpander(row)">
              <IconChevronRight :size="16" />
            </span>
            <span v-else class="palm-ui-tree__expander-placeholder" aria-hidden="true" />
            <span v-if="selectionMode === 'check'" class="palm-ui-tree__check" aria-hidden="true">
              <IconCheck v-if="checkedState(row.node) === true" :size="14" />
              <IconMinus v-else-if="checkedState(row.node) === 'mixed'" :size="14" />
            </span>
            <span class="palm-ui-tree__icon" aria-hidden="true">
              <slot name="icon" :node="row.node" :expanded="row.expanded">
                <component :is="row.node.icon ?? (row.branch ? (row.expanded ? IconFolderOpen : IconFolder) : IconFile)" :size="18" />
              </slot>
            </span>
            <span class="palm-ui-tree__text">
              <span :id="labelId(row.node.id)"><slot name="label" :node="row.node" :selected="selected.has(row.node.id)">{{ row.node.label }}</slot></span>
              <span v-if="row.node.description" :id="descriptionId(row.node.id)" class="palm-ui-tree__description">{{ row.node.description }}</span>
            </span>
            <div v-if="slots['row-actions']" class="palm-ui-tree__actions" @click.stop>
              <slot name="row-actions" :node="row.node" :expanded="row.expanded" :selected="selected.has(row.node.id)" />
            </div>
          </div>
          <div v-if="row.expanded && loadState(row.node) === 'loading'" class="palm-ui-tree__message"
            :style="{ '--palm-ui-tree-depth': row.level }" role="none"><span role="status">{{ copy.loading }}</span></div>
          <div v-else-if="row.expanded && loadState(row.node) === 'error'" class="palm-ui-tree__message"
            :style="{ '--palm-ui-tree-depth': row.level }" role="none">
            <span role="status">{{ copy.loadError }}</span>
            <Button size="sm" variant="ghost" @click="retry(row.node)">{{ copy.retry }}</Button>
          </div>
        </div>
      </div>
    </div>
    <div v-if="!rows.length" class="palm-ui-tree__message" role="status">
      <slot name="empty" :query="query">{{ filter ? copy.noResults : copy.empty }}</slot>
    </div>
  </div>
</template>
