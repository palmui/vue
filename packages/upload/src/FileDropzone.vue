<script setup lang="ts">
import { useTemplateRef } from 'vue'
import UploadControl from './file-upload/UploadControl.vue'
import type { FileDropzoneProps, FileUploadEvents, FileUploadSlots } from './file-upload/types.js'

const props = withDefaults(defineProps<FileDropzoneProps>(), { multiple: true, autoUpload: true })
const emit = defineEmits<FileUploadEvents>()
defineSlots<FileUploadSlots>()
const control = useTemplateRef<InstanceType<typeof UploadControl>>('control')
defineExpose({ pick: () => control.value?.pick(), uploadAll: () => control.value?.uploadAll() })
</script>

<template>
  <UploadControl ref="control" mode="dropzone" v-bind="props" @update:model-value="emit('update:modelValue', $event)"
    @reject="emit('reject', $event)" @success="(file, response) => emit('success', file, response)"
    @error="(file, error) => emit('error', file, error)">
    <template v-if="$slots['drop-icon']" #drop-icon><slot name="drop-icon" /></template>
    <template v-if="$slots['file-icon']" #file-icon="scope"><slot name="file-icon" v-bind="scope" /></template>
    <template v-if="$slots.footer" #footer="scope"><slot name="footer" v-bind="scope" /></template>
  </UploadControl>
</template>
