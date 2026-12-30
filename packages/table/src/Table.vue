<script setup lang="ts" generic="Row extends object">
import { IconArrowDown, IconArrowUp, IconArrowsSort } from '@tabler/icons-vue'
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { Checkbox } from '@palmui/vue-primitives'
import { DropdownMenu, vDropdownMenu, type DropdownMenuControls, type DropdownMenuItem } from '@palmui/vue-popover'
import { createTableEntries, tableRowIdentity, tableCollator, sortTableRows, nextTableSort, updateTableSelection, tableSelection } from '@palmui/table'
import TableBulkActions from './table/TableBulkActions.vue'
import type { TableBulkActionsSlot, TableCellSlot, TableColumn, TableProps, TableRowAction, TableRowKey, TableSort } from './table.types.js'

defineOptions({ inheritAttrs: false })

const {
  caption, columns, rows, rowKey, striped, gridLines, hideCaption, selectable, modifierRowSelection = true, rowMenu,
  selectAllLabel = 'Выбрать все видимые строки', rowSelectionLabel, emptyText = 'Нет данных', locale = 'ru',
  sortMode = 'local', bulkActionsPending = false, bulkActionsOptions, bulkActionsLabel = 'Действия с выбранными строками',
  selectedCountLabel, clearSelectionLabel = 'Снять выбор',
} = defineProps<TableProps<Row>>()
const sort = defineModel<TableSort | null>('sort')
const selectedKeys = defineModel<readonly TableRowKey[]>('selectedKeys')
const emit = defineEmits<{ 'row-action': [action: TableRowAction<Row>] }>()
defineSlots<{
  [name: `cell-${string}`]: (props: TableCellSlot<Row>) => unknown
  [name: `header-${string}`]: (props: { column: TableColumn<Row> }) => unknown
  empty?: () => unknown
  'bulk-actions'?: (props: TableBulkActionsSlot<Row>) => unknown
}>()

const region = useTemplateRef<HTMLDivElement>('region')
const bulkActions = useTemplateRef<InstanceType<typeof TableBulkActions>>('bulkActions')
const sortIcons = { ascending: IconArrowUp, descending: IconArrowDown, none: IconArrowsSort }
const collator = computed(() => tableCollator(locale))
const activeColumn = computed(() => columns.find(column => column.sortable && column.key === sort.value?.key))

const rowEntries = computed<{ key: TableRowKey; row: Row }[]>(previous => {
  const entries = columns.length ? createTableEntries(rows, rowKey) : []
  // An inline rowKey can change identity on every parent render.
  return previous?.length === entries.length && entries.every(({ key, row }, index) => previous[index]!.key === key && previous[index]!.row === row)
    ? previous : entries
})
const contextMenu = useTemplateRef<DropdownMenuControls>('contextMenu')
const triggerKey = tableRowIdentity
const menuRows = computed(() => new Map(rowEntries.value.map(entry => [triggerKey(entry.key), entry])))
// A changed row set, order or menu policy invalidates the previously displayed
// actions, even when a replacement row retains the same key. Closing also
// invalidates a selection waiting for the current Vue patch to finish.
watch([rowEntries, () => rowMenu, () => sort.value?.key, () => sort.value?.direction, () => sortMode, () => locale],
  () => contextMenu.value?.close(false), { flush: 'pre' })

function groupsForRow(trigger: HTMLElement) {
  const entry = menuRows.value.get(trigger.dataset.tableRowMenuKey ?? '')
  return entry ? rowMenu?.(entry.row) ?? [] : []
}

function selectRowAction(item: DropdownMenuItem, trigger: HTMLElement) {
  const entry = menuRows.value.get(trigger.dataset.tableRowMenuKey ?? '')
  if (entry && region.value?.contains(trigger) && trigger.isConnected) emit('row-action', { ...entry, item })
}

const orderedRows = computed(() => sortTableRows(rowEntries.value, columns, sort.value, sortMode, collator.value))

const displayedRows = computed(() => orderedRows.value.map(entry => ({
  ...entry,
  cells: columns.map(column => ({ column, value: column.value(entry.row) })),
})))

function directionFor(column: TableColumn<Row>) {
  return activeColumn.value === column ? sort.value?.direction : undefined
}

function changeSort(event: MouseEvent, column: TableColumn<Row>) {
  if (event.defaultPrevented) return
  sort.value = nextTableSort(sort.value, column.key)
}

const selectionState = computed(() => tableSelection(rowEntries.value, selectedKeys.value ?? []))
const selected = computed(() => new Set(selectionState.value.keys))
const visibleSelection = computed(() => selectionState.value.visible)
const allSelected = computed(() => selectionState.value.allSelected)

function clearSelection() {
  if (!bulkActionsPending) selectedKeys.value = []
}

// A keyed row can move or disappear when sorting or replacing data. Capture
// focus before the DOM patch, and never override a newer external focus.
watch([displayedRows, selected, () => selectable, () => bulkActionsPending], async (_, __, onCleanup) => {
  const host = region.value
  const focused = host && activeElementInTree(host)
  const bulk = bulkActions.value?.$el as HTMLElement | undefined
  if (!host || !focused || (!host.contains(focused) && !bulk?.contains(focused))) return
  const key = focused.closest<HTMLElement>('tr[data-table-row-key]')?.dataset.tableRowKey
  const sortKey = focused.closest<HTMLElement>('[data-table-sort-key]')?.dataset.tableSortKey
  let cancelled = false
  onCleanup(() => { cancelled = true })
  await nextTick()
  if (cancelled || region.value !== host || !canRestoreFocus(host, focused)) return
  const retained = focused.isConnected && !focused.matches(':disabled') && !focused.closest('[hidden],[inert]')
    && (host.contains(focused) || (bulkActions.value?.$el as HTMLElement | undefined)?.contains(focused))
  if (retained) {
    if (activeElementInTree(host) !== focused) (focused as HTMLElement).focus({ preventScroll: true })
    return
  }
  const row = key !== undefined && [...host.querySelectorAll<HTMLElement>('tr[data-table-row-key]')].find(el => el.dataset.tableRowKey === key)
  const header = sortKey !== undefined && [...host.querySelectorAll<HTMLButtonElement>('[data-table-sort-key]')].find(el => el.dataset.tableSortKey === sortKey && !el.disabled)
  const target = (row && row.querySelector<HTMLInputElement>('input[type=checkbox]:not(:disabled)')) || header || host
  target.focus({ preventScroll: true })
})

const bulkContext = computed<TableBulkActionsSlot<Row>>(() => ({
  selectedKeys: [...selected.value],
  visibleSelectedRows: visibleSelection.value.map(entry => entry.row),
  count: selected.value.size,
  pending: bulkActionsPending,
  clearSelection,
}))

function setSelected(keys: readonly TableRowKey[], checked: boolean) {
  selectedKeys.value = updateTableSelection(selected.value, keys, checked)
}

// The table owns the composite selection. Standalone Checkbox reset proposals
// must not change it, but Checkbox still reconciles to the controlled model.
function keepCheckboxControlled() {}

function changeSelection(event: Event, keys: readonly TableRowKey[]) {
  if (event.defaultPrevented || bulkActionsPending) return
  setSelected(keys, (event.currentTarget as HTMLInputElement).checked)
}

function setAllSelected(event: Event) {
  changeSelection(event, rowEntries.value.map(entry => entry.key))
}

const rowControlSelector = [
  'a[href]', 'button', 'input', 'select', 'textarea', 'label', 'summary', '[tabindex]',
  '[contenteditable]:not([contenteditable="false"])', '[role="button"]', '[role="link"]',
  '[role="checkbox"]', '[role="switch"]', '[role="menuitem"]', '[data-table-ignore-row-selection]',
].join(', ')

function selectRowWithModifier(event: MouseEvent, key: TableRowKey) {
  if (!selectable || !modifierRowSelection || bulkActionsPending || event.defaultPrevented) return
  if (event.button !== 0 || (!event.ctrlKey && !event.metaKey)) return
  const { target, currentTarget } = event
  if (!(target instanceof Element) || !(currentTarget instanceof Element) || target.closest('tr') !== currentTarget) return
  const control = target.closest(rowControlSelector)
  if (control && control !== currentTarget && currentTarget.contains(control)) return
  event.preventDefault()
  setSelected([key], !selected.value.has(key))
}
</script>

<template>
  <div ref="region" class="palm-ui-table" role="region" :aria-label="caption" tabindex="0" :data-striped="striped || undefined"
    :data-grid-lines="gridLines || undefined" v-bind="$attrs">
    <table>
      <caption :class="{ 'palm-ui-table__caption--hidden': hideCaption }"><span class="palm-ui-table__label">{{ caption }}</span></caption>
      <thead v-if="columns.length">
        <tr>
          <th v-if="selectable" class="palm-ui-table__selection" scope="col">
            <Checkbox :model-value="allSelected" :indeterminate="visibleSelection.length > 0 && !allSelected"
              :disabled="!rowEntries.length || bulkActionsPending" :aria-label="selectAllLabel"
              @update:model-value="keepCheckboxControlled" @change="setAllSelected" />
          </th>
          <th v-for="column in columns" :key="column.key" scope="col" :data-align="column.align"
            :data-sortable="column.sortable || undefined" :aria-sort="directionFor(column)" :aria-label="column.headerAriaLabel">
            <button v-if="column.sortable" class="palm-ui-table__sort" type="button" :data-table-sort-key="column.key" :aria-label="column.headerAriaLabel" @click="changeSort($event, column)">
              <span class="palm-ui-table__header-label"><slot :name="`header-${column.key}`" :column="column">{{ column.label }}</slot></span>
              <component :is="sortIcons[directionFor(column) ?? 'none']" :size="16" aria-hidden="true" />
            </button>
            <span v-else class="palm-ui-table__header-label"><slot :name="`header-${column.key}`" :column="column">{{ column.label }}</slot></span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ row, key, cells } in displayedRows" :key="key" v-dropdown-menu.context-only="rowMenu ? contextMenu : undefined"
          :data-table-row-key="triggerKey(key)" :data-table-row-menu-key="rowMenu ? triggerKey(key) : undefined" :data-selected="selectable && selected.has(key) || undefined"
          @click="selectRowWithModifier($event, key)">
          <td v-if="selectable" class="palm-ui-table__selection">
            <Checkbox :model-value="selected.has(key)" :disabled="bulkActionsPending" :aria-label="rowSelectionLabel?.(row) ?? `Выбрать строку ${key}`"
              @update:model-value="keepCheckboxControlled" @change="changeSelection($event, [key])" />
          </td>
          <component :is="column.rowHeader ? 'th' : 'td'" v-for="{ column, value } in cells" :key="column.key"
            :scope="column.rowHeader ? 'row' : undefined" :data-align="column.align">
            <slot :name="`cell-${column.key}`" :row="row" :column="column" :value="value">
              {{ value ?? '—' }}
            </slot>
          </component>
        </tr>
        <tr v-if="!orderedRows.length">
          <td class="palm-ui-table__empty" :colspan="columns.length ? columns.length + (selectable ? 1 : 0) : 1">
            <div class="palm-ui-table__label"><slot name="empty">{{ emptyText }}</slot></div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <DropdownMenu v-if="rowMenu" ref="contextMenu" :trigger="false" :groups="[]" :groups-for="groupsForRow" @select="selectRowAction" />
  <TableBulkActions v-if="selectable && selected.size && $slots['bulk-actions']" ref="bulkActions" :label="bulkActionsLabel"
    :summary="selectedCountLabel?.(selected.size) ?? `Выбрано: ${selected.size}`" :clear-label="clearSelectionLabel"
    :pending="bulkActionsPending" :options="bulkActionsOptions" @clear="clearSelection">
    <slot name="bulk-actions" v-bind="bulkContext" />
  </TableBulkActions>
</template>
