<script setup lang="ts">
import { IconX } from '@tabler/icons-vue'
import { IconButton } from '@palmui/vue-primitives'
import type { TableBulkActionsOptions } from '../table.types.js'

defineProps<{ label: string; summary: string; clearLabel: string; pending: boolean; options?: TableBulkActionsOptions | undefined }>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<{ default: () => unknown }>()
</script>

<template>
  <div class="palm-ui-table-bulk-actions" role="region" :aria-label="label" :aria-busy="pending || undefined"
    :data-position="options?.position ?? 'fixed'" :data-align="options?.align ?? 'center'">
    <div class="palm-ui-table-bulk-actions__layout" :data-clear="options?.showClear !== false || undefined">
      <strong class="palm-ui-table-bulk-actions__summary" role="status">{{ summary }}</strong>
      <div class="palm-ui-table-bulk-actions__controls"><slot /></div>
      <IconButton v-if="options?.showClear !== false" class="palm-ui-table-bulk-actions__clear" :label="clearLabel"
        :disabled="pending" size="sm" effect="scale-fill" @click="emit('clear')">
        <IconX :size="16" />
      </IconButton>
    </div>
  </div>
</template>
