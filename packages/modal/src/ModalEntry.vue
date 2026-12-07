<script setup lang="ts">
import { computed, onBeforeUnmount, provide, shallowRef } from 'vue';
import Dialog from './Dialog.vue';
import { modalContentKey } from './context.js';
import type { ModalEntry, ModalService } from './types.js';
import type { ModalHostControls } from '@palmui/modal';

const { entry, service } = defineProps<{ entry: ModalEntry; service: ModalService }>();
const open = shallowRef(true);
const options = computed(() => {
  const { component: _component, props: _props, content: _content, onCloseError: _error, ...dialog } = entry.options;
  return dialog;
});
provide(modalContentKey, {
  close: value => service.close(entry.id, value),
  cancel: () => service.cancel(entry.id),
});
function bind(instance: unknown) { service.attach(entry.id, instance ? instance as ModalHostControls : undefined); }
onBeforeUnmount(() => service.attach(entry.id, undefined));
</script>
<template>
  <Dialog :ref="bind" v-bind="options" v-model="open" @after-close="service.finish(entry.id, $event.reason)" @close-error="entry.options.onCloseError?.($event)">
    <component v-if="entry.options.component" :is="entry.options.component" v-bind="entry.options.props" />
    <p v-else>{{ entry.options.content }}</p>
  </Dialog>
</template>
