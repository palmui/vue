<script setup lang="ts">
import { IconDots } from '@tabler/icons-vue'
defineSlots<{ default?(): unknown }>()
</script>
<template><span class="palm-ui-breadcrumb-ellipsis" aria-hidden="true"><slot><IconDots :size="16" /></slot></span></template>
