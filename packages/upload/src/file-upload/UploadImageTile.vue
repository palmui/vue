<script setup lang="ts">
import { onMounted, shallowRef, watch } from 'vue'
import { IconPhoto, IconRefresh, IconX } from '@tabler/icons-vue'
import { IconButton } from '@palmui/vue-primitives'
import UploadProgress from './UploadProgress.vue'
import { fileLabel } from './labels.js'
import { isImage } from './validation.js'
import type { FileUploadItem, FileUploadLabels } from './types.js'

const props = defineProps<{ item: FileUploadItem; labels: Required<FileUploadLabels>; size: string; disabled?: boolean | undefined; canRetry: boolean }>()
const emit = defineEmits<{ remove: []; retry: [] }>()
const src = shallowRef<string>()
let releasePreview: (() => void) | undefined
onMounted(() => watch(() => props.item.file, (file, _, onCleanup) => {
  src.value = undefined
  if (!isImage(file) || typeof URL.createObjectURL !== 'function') return
  let url: string
  try { url = URL.createObjectURL(file) }
  catch { return }
  let active = true
  const release = () => {
    if (!active) return
    active = false
    if (src.value === url) src.value = undefined
    if (releasePreview === release) releasePreview = undefined
    URL.revokeObjectURL(url)
  }
  releasePreview = release
  onCleanup(release)
  src.value = url
}, { immediate: true }))
function previewError(event: Event) {
  // Ignore events from a retired image and release a failed URL immediately.
  if ((event.currentTarget as HTMLImageElement).getAttribute('src') === src.value) releasePreview?.()
}
</script>

<template>
  <li class="palm-ui-image-upload__tile" :data-upload-id="item.id" :title="item.file.name">
    <div class="palm-ui-image-upload__media">
      <img v-if="src" :key="src" :src="src" :alt="item.file.name" @error="previewError" />
      <span v-else class="palm-ui-image-upload__fallback" role="img" :aria-label="item.file.name"><IconPhoto :size="24" aria-hidden="true" /></span>
      <UploadProgress v-if="item.status === 'uploading'" :value="item.progress" :label="fileLabel(labels.progress, item.file)" />
      <span class="palm-ui-image-upload__badge palm-ui-image-upload__size">{{ size }}</span>
      <span v-if="item.status === 'uploading' && item.progress !== null" class="palm-ui-image-upload__badge palm-ui-image-upload__percent" aria-hidden="true">{{ Math.round(item.progress) }}%</span>
    </div>
    <span role="status" :class="item.status === 'queued' && !canRetry ? 'palm-ui-file-upload__sr-only' : 'palm-ui-image-upload__status'"
      :data-error="item.status === 'error' || undefined" :data-cancelled="item.status === 'cancelled' || undefined">
      {{ item.status === 'queued' && !canRetry ? labels.selected : labels[item.status] }}
    </span>
    <IconButton class="palm-ui-file-upload__action palm-ui-image-upload__remove" variant="secondary" size="sm"
      :label="fileLabel(labels.remove, item.file)" :disabled="disabled" @click="emit('remove')"><IconX :size="18" /></IconButton>
    <IconButton v-if="canRetry && (item.status === 'error' || item.status === 'cancelled')"
      class="palm-ui-file-upload__action palm-ui-image-upload__retry" variant="secondary" size="sm"
      :label="fileLabel(labels.retry, item.file)" :disabled="disabled" @click="emit('retry')"><IconRefresh :size="18" /></IconButton>
  </li>
</template>
