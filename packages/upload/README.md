# @palmui/vue-upload

File fields, dropzones and image uploads with validation, queueing and caller-owned transport.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/forms/styles.css';
import '@palmui/upload/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { FileUpload } from '@palmui/vue-upload';
const files = ref<readonly File[]>([]);
</script>

<template>
  <FileUpload v-model="files" label="Attachments" multiple :max-files="3" />
</template>
```

This example selects files; it does not transmit them. Supply the upload transport to perform network uploads.

## API

- FileUpload, FileDropzone, ImageUpload: modelValue/defaultValue (readonly File[]), label, hint, accept, multiple, maxFiles, maxFileSize, upload, autoUpload, concurrency, disabled, locale and labels. FileUpload also accepts appearance and size.
- Events: update:modelValue(files), reject(rejections), success(file, response), error(file, error).
- Slots: drop-icon; file-icon({ item }); footer({ items, canUpload, upload }).
- FileUpload exposes pick() and uploadAll().
- fileUploadLabels and fileLabel provide presentation labels; transport, context, item, status and rejection types are exported.

A controlled parent must accept model changes before the queue uploads accepted files. Automatic uploads are limited to files from actual selection proposals adopted by the parent during the next Vue update. Independently supplied files and superseded validation results are not uploaded automatically. Client validation is a convenience; enforce file validation and authorization on the server.

**Reference:** [file-upload](https://github.com/palmui/palmui.github.io/blob/main/docs/components/file-upload.md) · [Native API](https://github.com/palmui/upload)

License: UNLICENSED.
