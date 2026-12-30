# @palmui/vue-table

Typed data tables with local or manual sorting, row selection and custom actions.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/popover/styles.css';
import '@palmui/table/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Table, type TableColumn, type TableRowKey } from '@palmui/vue-table';
const rows = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }];
const columns: TableColumn<(typeof rows)[number]>[] = [{ key: 'name', label: 'Name', value: row => row.name }];
const selected = ref<readonly TableRowKey[]>([]);
</script>

<template>
  <Table caption="Staff" :rows="rows" :columns="columns" :row-key="row => row.id"
    selectable v-model:selected-keys="selected" />
</template>
```

## API

Required props: caption, columns, rows, rowKey. Columns define key, label and value, with optional sortValue, sortable, rowHeader and align. Other props configure striped/gridLines/hideCaption, selectable/modifierRowSelection, rowMenu, sortMode (local/manual), bulkActionsPending/bulkActionsOptions, labels, emptyText and locale.

Models: v-model:sort (key and direction, or null) and v-model:selectedKeys (readonly row keys). Selection retains hidden-page keys. Event: row-action({ row, key, item }). Row menus close when row data, sorting or their menu policy changes; a pending action invalidated by that update is not emitted (including same-key row replacements).

Native form reset preserves the current table selection. To reset it with a form, set `v-model:selectedKeys` from the form's reset handler.

Slots: cell-{key} ({ row, column, value }), header-{key} ({ column }), empty, bulk-actions ({ selectedKeys, visibleSelectedRows, count, pending, clearSelection }).

**Reference:** [table](https://github.com/palmui/palmui.github.io/blob/main/docs/components/table.md) · [Native API](https://github.com/palmui/table)

License: UNLICENSED.
