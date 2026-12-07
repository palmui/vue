<script setup lang="ts">
import type { BreadcrumbProps } from './types.js'
const { label = 'Хлебные крошки' } = defineProps<BreadcrumbProps>()
defineSlots<{ default(): unknown }>()
</script>
<template><nav class="palm-ui-breadcrumb" :aria-label="label" dir="ltr"><slot /></nav></template>
