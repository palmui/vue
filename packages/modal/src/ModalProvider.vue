<script setup lang="ts">
import { onBeforeMount, onBeforeUnmount, provide } from 'vue';
import { useStoreSnapshot } from '@palmui/vue-core';
import ModalEntry from './ModalEntry.vue';
import { createModalService, modalServiceKey } from './context.js';
import type { ModalService } from './types.js';

const props = defineProps<{ service?: ModalService }>();
// The service is stable for the provider's entire lifetime.
const service = props.service ?? createModalService();
const entries = useStoreSnapshot(service);
provide(modalServiceKey, service);
let release: (() => void) | undefined;
onBeforeMount(() => { release = service.host(); });
onBeforeUnmount(() => { release?.(); release = undefined; });
</script>
<template>
  <slot />
  <ModalEntry v-for="entry in entries" :key="entry.id" :entry="entry" :service="service" />
</template>
