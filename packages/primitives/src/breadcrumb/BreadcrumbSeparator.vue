<script setup lang="ts">
import { IconChevronRight } from '@tabler/icons-vue'
defineSlots<{ default?(): unknown }>()
</script>
<template><li class="palm-ui-breadcrumb-separator" role="presentation" aria-hidden="true"><slot><IconChevronRight :size="16" /></slot></li></template>
