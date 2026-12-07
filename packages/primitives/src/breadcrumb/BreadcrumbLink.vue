<script setup lang="ts">
import { computed } from 'vue'
import type { BreadcrumbLinkProps } from './types.js'
const { href, as = 'a' } = defineProps<BreadcrumbLinkProps>()
// An absent href must not override a router component's resolved anchor URL.
const linkProps = computed(() => href === undefined ? {} : { href })
defineSlots<{ default?(): unknown }>()
</script>
<template><component :is="as" v-bind="linkProps" class="palm-ui-breadcrumb-link"><slot /></component></template>
