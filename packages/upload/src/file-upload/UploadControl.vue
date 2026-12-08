<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconPaperclip, IconPlus, IconUpload } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { Field } from '@palmui/vue-forms'
import { createFileSizeFormatter } from '@palmui/upload'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import UploadAttachments from './UploadAttachments.vue'
import UploadImageTile from './UploadImageTile.vue'
import { useFileUploadQueue } from './useFileUploadQueue.js'
import { fileUploadLabels } from './labels.js'
import { imageAccept, isImage } from './validation.js'
import type { FileUploadEvents, FileUploadProps, FileUploadSlots } from './types.js'

const props = defineProps<FileUploadProps & { mode: 'field' | 'dropzone' | 'images' }>()
const emit = defineEmits<FileUploadEvents>()
defineSlots<FileUploadSlots>()
const accept = computed(() => props.accept || (props.mode === 'images' ? imageAccept : undefined))
const { add, remove, cancel, retry, uploadAll, canUpload, items, rejections } = useFileUploadQueue(
  () => ({ ...props, accept: accept.value }),
  { update: files => emit('update:modelValue', files), reject: rejected => emit('reject', rejected),
    success: (file, response) => emit('success', file, response), error: (file, error) => emit('error', file, error) },
  file => props.mode !== 'images' || isImage(file),
)
const labels = computed(() => ({ ...fileUploadLabels, ...props.labels }))
const title = computed(() => props.label ?? (props.mode === 'images' ? labels.value.imagesLabel : labels.value.label))
const fieldValue = computed(() => items.value.length > 1 ? labels.value.fileCount.replace('{count}', String(items.value.length))
  : items.value[0]?.file.name ?? labels.value.pick)
const id = useId()
const root = useTemplateRef<HTMLElement>('root')
const input = useTemplateRef<HTMLInputElement>('input')
const dragDepth = shallowRef(0)
const formatSize = computed(() => createFileSizeFormatter(props.locale))
const sizeOf = (bytes: number) => formatSize.value(bytes)
const hintText = computed(() => props.hint || (props.maxFileSize !== undefined && Number.isFinite(props.maxFileSize)
  ? labels.value.maxSize.replace('{size}', () => sizeOf(Math.max(0, props.maxFileSize!))) : ''))

function pick() {
  if (!props.disabled) input.value?.click()
}
function onChange(event: Event) {
  const element = event.currentTarget as HTMLInputElement
  add(Array.from(element.files ?? []))
  element.value = ''
}
function fileDrag(event: DragEvent) {
  return event.dataTransfer?.types.includes('Files') || Boolean(event.dataTransfer?.files.length)
}
function onDragEnter(event: DragEvent) {
  if (!fileDrag(event)) return
  event.preventDefault()
  if (!props.disabled) dragDepth.value++
}
function onDragOver(event: DragEvent) {
  if (!fileDrag(event)) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = props.disabled ? 'none' : 'copy'
}
function onDragLeave() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}
function onDrop(event: DragEvent) {
  if (!fileDrag(event)) return
  event.preventDefault()
  dragDepth.value = 0
  add(Array.from(event.dataTransfer?.files ?? []))
}
watch(() => props.disabled, disabled => { if (disabled) dragDepth.value = 0 })

watch(items, async (next, previous, onCleanup) => {
  const host = root.value
  const focused = host && activeElementInTree(host)
  const row = focused?.closest<HTMLElement>('[data-upload-id]')
  const key = row?.dataset.uploadId
  if (!host || !focused || !row || !key || !host.contains(row)) return
  const index = previous.findIndex(item => item.id === key)
  const current = next.find(item => item.id === key)
  if (index < 0 || current?.status === previous[index]?.status && next[index]?.id === key) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  await nextTick()
  if (cancelled || root.value !== host || !canRestoreFocus(host, focused)) return
  const retained = focused.isConnected && host.contains(focused) && !focused.matches(':disabled') && !focused.closest('[hidden],[inert]')
  if (retained) {
    if (activeElementInTree(host) !== focused) (focused as HTMLElement).focus({ preventScroll: true })
    return
  }
  const nextKey = current?.id ?? items.value[Math.min(index, items.value.length - 1)]?.id
  const nextRow = nextKey && [...host.querySelectorAll<HTMLElement>('[data-upload-id]')].find(element => element.dataset.uploadId === nextKey)
  const action = nextRow && nextRow.querySelector<HTMLButtonElement>('.palm-ui-file-upload__action:not(:disabled)')
  const picker = host.querySelector<HTMLButtonElement>('[data-upload-picker]:not(:disabled)')
  ;(action || picker)?.focus({ preventScroll: true })
})

defineExpose({ pick, uploadAll })
</script>

<template>
  <section ref="root" class="palm-ui-file-upload" :data-mode="mode" role="group" :aria-label="title">
    <input ref="input" type="file" hidden :accept="accept" :multiple="multiple" :disabled="disabled" @change="onChange" />

    <Field v-if="mode === 'field'" :control-id="`${id}-pick`" :label="title" :hint="hintText" :appearance="appearance" :size="size"
      v-slot="{ id: fieldId, describedBy }">
      <button :id="fieldId" type="button" class="palm-ui-input palm-ui-file-upload__field" data-upload-picker
        :aria-label="labels.pick" :aria-describedby="[describedBy, items.length ? `${id}-value` : ''].filter(Boolean).join(' ') || undefined"
        :disabled="disabled" @click="pick">
        <span class="palm-ui-file-upload__file-icon" aria-hidden="true"><slot name="drop-icon"><IconPaperclip :size="18" /></slot></span>
        <span :id="`${id}-value`" class="palm-ui-file-upload__field-value" :data-placeholder="!items.length || undefined">{{ fieldValue }}</span>
        <IconUpload :size="18" aria-hidden="true" />
      </button>
    </Field>

    <div v-else-if="mode === 'dropzone'" class="palm-ui-file-upload__dropzone" :data-dragging="dragDepth > 0 || undefined" :data-disabled="disabled || undefined"
      @dragenter="onDragEnter" @dragover="onDragOver" @dragleave="onDragLeave" @drop="onDrop">
      <button type="button" class="palm-ui-file-upload__drop-button" data-upload-picker :aria-label="labels.pick"
        :aria-describedby="hintText ? `${id}-drop ${id}-hint` : `${id}-drop`" :disabled="disabled" @click="pick">
        <span class="palm-ui-file-upload__drop-icon" aria-hidden="true"><slot name="drop-icon"><IconUpload :size="20" /></slot></span>
        <span :id="`${id}-drop`" class="palm-ui-file-upload__drop-prompt">{{ labels.drop }}</span>
        <span v-if="hintText" :id="`${id}-hint`" class="palm-ui-file-upload__hint">{{ hintText }}</span>
      </button>
    </div>

    <div v-else class="palm-ui-image-upload__heading">
      <span class="palm-ui-field__label">{{ title }}</span>
      <span v-if="hintText" :id="`${id}-hint`" class="palm-ui-file-upload__hint">{{ hintText }}</span>
    </div>

    <div v-if="rejections.length" class="palm-ui-file-upload__errors" role="alert">
      <ul>
        <li v-for="({ file, reason }, index) in rejections" :key="index">
          <span class="palm-ui-file-upload__filename">{{ file.name }}</span> · {{ labels[reason] }}
        </li>
      </ul>
    </div>

    <ul v-if="mode === 'images'" class="palm-ui-image-upload__grid" role="list" :aria-label="title">
      <UploadImageTile v-for="item in items" :key="item.id" :item="item" :labels="labels" :size="sizeOf(item.file.size)"
        :can-retry="Boolean(upload)" :disabled="disabled" @remove="remove(item)" @retry="retry(item)" />
      <li role="presentation">
        <button type="button" class="palm-ui-image-upload__add" data-upload-picker :aria-label="labels.addImages"
          :aria-describedby="hintText ? `${id}-hint` : undefined" :title="labels.addImages" :disabled="disabled" @click="pick">
          <span aria-hidden="true"><slot name="drop-icon"><IconPlus :size="24" /></slot></span>
        </button>
      </li>
    </ul>
    <div v-else-if="items.length" class="palm-ui-file-upload__attachments">
      <span v-if="mode === 'dropzone'" class="palm-ui-file-upload__attachments-label">{{ labels.attachments }}</span>
      <UploadAttachments :items="items" :labels="labels" :size-of="sizeOf" :can-retry="Boolean(upload)" :show-cancel="mode === 'field'"
        :disabled="disabled" @remove="remove" @cancel="cancel" @retry="retry">
        <template v-if="$slots['file-icon']" #file-icon="scope"><slot name="file-icon" v-bind="scope" /></template>
      </UploadAttachments>
    </div>

    <slot name="footer" :items="items" :can-upload="canUpload && !disabled" :upload="uploadAll">
      <div v-if="upload && items.length && !autoUpload" class="palm-ui-file-upload__footer">
        <Button :disabled="disabled" :aria-disabled="!canUpload || undefined" @click="uploadAll">{{ labels.upload }}</Button>
      </div>
    </slot>
  </section>
</template>

