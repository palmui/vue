<script setup lang="ts">
import { IconMicrophone, IconPaperclip, IconPhoto, IconPlayerStop, IconRefresh, IconX } from '@tabler/icons-vue'
import { IconButton } from '@palmui/vue-primitives'
import UploadProgress from './UploadProgress.vue'
import { fileLabel } from './labels.js'
import type { FileUploadItem, FileUploadLabels } from './types.js'

defineProps<{
  items: readonly FileUploadItem[]; labels: Required<FileUploadLabels>; sizeOf: (bytes: number) => string;
  disabled?: boolean | undefined; canRetry: boolean; showCancel: boolean;
}>()
const emit = defineEmits<{ remove: [item: FileUploadItem]; retry: [item: FileUploadItem]; cancel: [item: FileUploadItem] }>()
defineSlots<{ 'file-icon'?(scope: { item: FileUploadItem }): unknown }>()
function iconFor(file: File) {
  if (file.type.startsWith('image/')) return IconPhoto
  if (file.type.startsWith('audio/')) return IconMicrophone
  return IconPaperclip
}
</script>

<template>
  <ul class="palm-ui-file-upload__list" role="list" :aria-label="labels.attachments">
    <li v-for="item in items" :key="item.id" :data-upload-id="item.id" class="palm-ui-file-upload__row">
      <div class="palm-ui-file-upload__attachment">
        <UploadProgress v-if="item.status === 'uploading'" :value="item.progress" :label="fileLabel(labels.progress, item.file)" />
        <span class="palm-ui-file-upload__file-icon" aria-hidden="true">
          <slot name="file-icon" :item="item"><component :is="iconFor(item.file)" :size="18" /></slot>
        </span>
        <div class="palm-ui-file-upload__details">
          <span class="palm-ui-file-upload__filename">{{ item.file.name }}</span>
          <span role="status" :class="item.status === 'error' || item.status === 'cancelled' ? 'palm-ui-file-upload__meta' : 'palm-ui-file-upload__sr-only'"
            :data-error="item.status === 'error' || undefined">
            {{ item.status === 'queued' && !canRetry ? labels.selected : labels[item.status] }}
          </span>
        </div>
        <div class="palm-ui-file-upload__meta palm-ui-file-upload__size">
          <span>{{ sizeOf(item.file.size) }}</span>
          <span v-if="item.status === 'uploading' && item.progress !== null" aria-hidden="true">{{ Math.round(item.progress) }}%</span>
        </div>
        <IconButton v-if="showCancel && item.status === 'uploading'" class="palm-ui-file-upload__action" size="sm" effect="scale-fill"
          :disabled="disabled" :label="fileLabel(labels.cancel, item.file)" @click="emit('cancel', item)"><IconPlayerStop :size="18" /></IconButton>
        <IconButton v-if="canRetry && (item.status === 'error' || item.status === 'cancelled')" class="palm-ui-file-upload__action" size="sm" effect="scale-fill"
          :disabled="disabled" :label="fileLabel(labels.retry, item.file)" @click="emit('retry', item)"><IconRefresh :size="18" /></IconButton>
      </div>
      <div class="palm-ui-file-upload__remove">
        <IconButton class="palm-ui-file-upload__action" size="sm" effect="scale-fill" :disabled="disabled"
          :label="fileLabel(labels.remove, item.file)" @click="emit('remove', item)"><IconX :size="18" /></IconButton>
      </div>
    </li>
  </ul>
</template>
