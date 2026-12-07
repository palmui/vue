<script setup lang="ts">
const { value, label } = defineProps<{ value: number | null; label: string }>()
</script>

<template>
  <span class="palm-ui-file-upload__progress" role="progressbar" :aria-label="label"
    :aria-valuenow="value ?? undefined" :data-indeterminate="value === null || undefined"
    :style="value === null ? undefined : { '--palm-ui-upload-progress': value / 100 }" />
</template>
