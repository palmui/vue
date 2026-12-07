<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconCheck, IconChevronRight, IconFile, IconFolder, IconFolderOpen, IconMinus } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { SearchInput } from '@palmui/vue-forms'
import { filterTree, selectableLeaves, visibleTreeRows, type TreeRow as NavigationTreeRow } from '@palmui/navigation'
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
const selected = computed(() => new Set(selectedModel.value ?? localSelected.value))
const checked = computed(() => new Set(checkedModel.value ?? localChecked.value))
type LoadState = { state: 'loading' | 'error' } | { state: 'loaded'; children: readonly TreeNode[] }
const loads = shallowRef(new Map<string, LoadState>())

function childrenFor(node: TreeNode) {
  const cached = loads.value.get(node.id)
  return node.children ?? (cached?.state === 'loaded' ? cached.children : undefined)
}
const matches = computed(() => filter.value ? filterTree(items, filter.value, childrenFor) : null)
const rows = computed(() => visibleTreeRows(items, childrenFor, opened.value, matches.value))
const enabled = computed(() => rows.value.filter(row => !row.node.disabled))
const tabStop = computed(() => enabled.value.find(row => row.node.id === focused.value)?.node.id
  ?? enabled.value.find(row => selected.value.has(row.node.id) || checked.value.has(row.node.id))?.node.id
  ?? enabled.value[0]?.node.id)
const leaves = computed(() => selectionMode === 'check' ? selectableLeaves(items, childrenFor) : new Map<string, readonly string[]>())
const virtualHeight = computed(() => virtual && Number.isFinite(virtual.height) && virtual.height > 0 ? virtual.height : undefined)
const activeRow = shallowRef<string>()
const { rendered, totalHeight, observeRow, readViewport, reveal } = useVirtualTreeRows(tree, rows, virtualHeight, tabStop, activeRow)

const rowId = (key: string) => `${id}-tree-${encodeURIComponent(key)}`
const labelId = (key: string) => `${rowId(key)}-label`
const descriptionId = (key: string) => `${rowId(key)}-description`
function setLoad(key: string, status: LoadState) {
  loads.value = new Map(loads.value).set(key, status)
}
function updateChecked(next: Set<string>) {
  localChecked.value = [...next]
  checkedModel.value = localChecked.value
}
async function fetchChildren(node: TreeNode) {
  if (!loadChildren || node.disabled || !node.hasChildren || childrenFor(node) || loads.value.get(node.id)?.state === 'loading') return
  const pending: LoadState = { state: 'loading' }
  setLoad(node.id, pending)
  try {
    const children = await loadChildren(node)
    if (loads.value.get(node.id) !== pending) return
    const wasChecked = selectionMode === 'check' && checked.value.has(node.id)
    setLoad(node.id, { state: 'loaded', children })
    if (wasChecked && children.length) {
      const next = new Set(checked.value)
      next.delete(node.id)
      for (const key of leaves.value.get(node.id) ?? []) next.add(key)
      updateChecked(next)
    }
  } catch (error) {
    if (loads.value.get(node.id) !== pending) return
    setLoad(node.id, { state: 'error' })
    emit('load-error', node, error)
  }
}
watch(() => items, () => { loads.value = new Map() }, { flush: 'sync' })
onScopeDispose(() => loads.value.clear())
onMounted(() => {
  watch(rows, visible => {
    for (const row of visible) {
      if (row.expanded && !loads.value.has(row.node.id)) void fetchChildren(row.node)
    }
  }, { immediate: true, flush: 'post' })
})

function checkedState(node: TreeNode) {
  const keys = leaves.value.get(node.id) ?? []
  const total = keys.filter(key => checked.value.has(key)).length
  return total > 0 && (total === keys.length || 'mixed')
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
    const next = new Set(checked.value)
    const remove = checkedState(row.node) === true
    for (const key of leaves.value.get(row.node.id) ?? []) {
      if (remove) next.delete(key)
      else next.add(key)
    }
    updateChecked(next)
  } else if (selectionMode !== 'none') {
    const key = row.node.id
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
  if (!key) return
  focused.value = key
  const focus = () => tree.value?.ownerDocument.getElementById(rowId(key))?.focus()
  if (!virtualHeight.value) { focus(); return }
  reveal(key)
  void nextTick(() => { if (focused.value === key) focus() })
}
function trackActiveRow(event: FocusEvent) {
  const target = event.type === 'focusout' ? event.relatedTarget : event.target
  const row = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tree-key]')
  activeRow.value = row && tree.value?.contains(row) ? row.dataset.treeKey : undefined
}
watch(rows, async (visible, previous) => {
  const host = tree.value
  const key = activeRow.value
  if (!host || key === undefined || visible.some(row => row.node.id === key)) return
  const document = host.ownerDocument
  const previousFocus = document.activeElement
  if (!host.contains(previousFocus)) return
  const parents = new Map(previous.map(row => [row.node.id, row.parent]))
  if (!parents.has(key)) return
  await nextTick()
  if (tree.value !== host || (document.activeElement !== previousFocus && document.activeElement !== document.body)) return
  const enabledKeys = new Set(enabled.value.map(row => row.node.id))
  let parent = parents.get(key)
  while (parent != null && !enabledKeys.has(parent)) parent = parents.get(parent)
  focusRow(parent ?? tabStop.value)
})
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
  const index = rows.indexOf(row)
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
      else if (loads.value.get(row.node.id)?.state === 'error') void fetchChildren(row.node)
      else focusRow(rows.find(child => child.parent === row.node.id)?.node.id)
      break
    case collapseKey:
      if (row.expanded && !matches.value) setExpanded(row, false)
      else focusRow(rows.find(parent => parent.node.id === row.parent)?.node.id)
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
    <SearchInput v-if="searchable" v-model="query" :label="copy.search" :placeholder="copy.search"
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
            :aria-disabled="row.node.disabled || undefined" :aria-busy="loads.get(row.node.id)?.state === 'loading' || undefined"
            :aria-level="row.level" :aria-posinset="row.position" :aria-setsize="row.siblingCount"
            :aria-expanded="row.branch ? row.expanded : undefined"
            :aria-selected="selectionMode === 'single' || selectionMode === 'multiple' ? selected.has(row.node.id) : undefined"
            :aria-checked="selectionMode === 'check' ? checkedState(row.node) : undefined"
            @focus="focused = row.node.id" @click="clickRow(row)" @keydown="onKeydown($event, row)">
            <span v-if="row.branch" class="palm-ui-tree__expander" aria-hidden="true"
              @click.stop="focusRow(row.node.disabled ? undefined : row.node.id); setExpanded(row, !row.expanded)">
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
          <div v-if="row.expanded && loads.get(row.node.id)?.state === 'loading'" class="palm-ui-tree__message"
            :style="{ '--palm-ui-tree-depth': row.level }" role="none"><span role="status">{{ copy.loading }}</span></div>
          <div v-else-if="row.expanded && loads.get(row.node.id)?.state === 'error'" class="palm-ui-tree__message"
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
