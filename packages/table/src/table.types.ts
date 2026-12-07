import type { DropdownMenuGroup, DropdownMenuItem } from '@palmui/vue-popover'
import type { TableValue, TableRowKey, TableBulkActionsOptions, TableSort, TableColumn } from '@palmui/table'
export type { TableValue, TableRowKey, TableBulkActionsOptions, TableSort, TableColumn } from '@palmui/table'

export interface TableProps<Row> {
  caption: string
  columns: readonly TableColumn<Row>[]
  rows: readonly Row[]
  rowKey: (row: Row) => TableRowKey
  striped?: boolean | undefined
  gridLines?: boolean | undefined
  hideCaption?: boolean | undefined
  selectable?: boolean | undefined
  modifierRowSelection?: boolean | undefined
  rowMenu?: ((row: Row) => readonly DropdownMenuGroup[]) | undefined
  selectAllLabel?: string | undefined
  rowSelectionLabel?: ((row: Row) => string) | undefined
  sortMode?: 'local' | 'manual' | undefined
  bulkActionsPending?: boolean | undefined
  bulkActionsOptions?: TableBulkActionsOptions | undefined
  bulkActionsLabel?: string | undefined
  selectedCountLabel?: ((count: number) => string) | undefined
  clearSelectionLabel?: string | undefined
  emptyText?: string | undefined
  locale?: string | undefined
}

export interface TableCellSlot<Row> {
  row: Row
  column: TableColumn<Row>
  value: TableValue
}

export interface TableRowAction<Row> {
  row: Row
  key: TableRowKey
  item: DropdownMenuItem
}

export interface TableBulkActionsSlot<Row> {
  readonly selectedKeys: readonly TableRowKey[]
  readonly visibleSelectedRows: readonly Row[]
  readonly count: number
  readonly pending: boolean
  readonly clearSelection: () => void
}
