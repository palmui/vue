<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from 'vue';
import Dialog from './Dialog.vue';
import { dialogDefaults } from './defaults.js';
import type { DrawerProps, DialogEmits, DialogSlots, ModalRequestReason } from './types.js';

defineOptions({ inheritAttrs: false });
const model = defineModel<boolean>({ default: false });
const props = withDefaults(defineProps<DrawerProps>(), { ...dialogDefaults, side: 'right', closeLabel: 'Закрыть панель' });
const emit = defineEmits<DialogEmits>();
defineSlots<DialogSlots>();
const attrs = useAttrs();
const dialog = useTemplateRef<InstanceType<typeof Dialog>>('dialog');
defineExpose({
  open: () => dialog.value?.open() ?? Promise.resolve(false),
  close: () => dialog.value?.close() ?? Promise.resolve(true),
  toggle: () => dialog.value?.toggle() ?? Promise.resolve(false),
  focus: () => dialog.value?.focus(),
  requestClose: (reason: ModalRequestReason) => dialog.value?.requestClose(reason) ?? Promise.resolve(true),
  isOpen: computed(() => model.value),
});
</script>
<template>
  <Dialog v-bind="{ ...attrs, ...props }" ref="dialog" v-model="model"
    @open="emit('open')" @after-open="emit('after-open')" @close="emit('close', $event)"
    @after-close="emit('after-close', $event)" @close-prevented="emit('close-prevented', $event)" @close-error="emit('close-error', $event)">
    <template #default="scope"><slot v-bind="scope" /></template>
    <template v-if="$slots.header" #header="scope"><slot name="header" v-bind="scope" /></template>
    <template v-if="$slots.footer" #footer="scope"><slot name="footer" v-bind="scope" /></template>
  </Dialog>
</template>
