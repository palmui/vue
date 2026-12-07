<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef } from 'vue';
import { useDialog } from './useDialog.js';
import { dialogDefaults } from './defaults.js';
import type { DialogSurfaceProps, DialogEmits, DialogSlots } from './types.js';

defineOptions({ inheritAttrs: false });
const model = defineModel<boolean>({ default: false });
const props = withDefaults(defineProps<DialogSurfaceProps>(), dialogDefaults);
const emit = defineEmits<DialogEmits>();
defineSlots<DialogSlots>();
const attrs = useAttrs();
const id = 'palm-ui-dialog-' + useId();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const panel = useTemplateRef<HTMLElement>('panel');
const panelStyle = computed(() => props.side ? props.size ? { '--palm-drawer-size': props.size } : undefined : props.width ? { maxInlineSize: props.width } : undefined);
const { controller, rendered, isOpen } = useDialog(props, model, dialog, panel, event => {
  switch (event.type) {
    case 'open': emit('open'); break;
    case 'after-open': emit('after-open'); break;
    case 'close': emit('close', { reason: event.reason }); break;
    case 'after-close': emit('after-close', { reason: event.reason }); break;
    case 'close-prevented': emit('close-prevented', { reason: event.reason }); break;
    case 'error': emit('close-error', event.error); break;
  }
});
function dismiss() { return controller.requestClose('button'); }
defineExpose({
  open: controller.open, close: controller.close, toggle: controller.toggle, focus: controller.focus,
  requestClose: controller.requestClose, isOpen,
});
</script>

<template>
  <dialog v-bind="attrs" ref="dialog" class="palm-ui-dialog" :class="{ 'palm-ui-dialog--drawer': props.side }"
    :data-side="props.side" :open="undefined" data-state="closed" aria-modal="true"
    :aria-labelledby="attrs['aria-labelledby'] as string | undefined ?? (rendered && props.title && !$slots.header && !attrs['aria-label'] ? id + '-title' : undefined)"
    :aria-label="attrs['aria-label'] as string | undefined ?? (attrs['aria-labelledby'] ? undefined : $slots.header ? props.title || 'Модальное окно' : !props.title ? 'Модальное окно' : undefined)"
    :aria-describedby="attrs['aria-describedby'] as string | undefined ?? (rendered && props.description ? id + '-description' : undefined)">
    <section v-if="rendered" ref="panel" class="palm-ui-dialog__panel"
      :class="{ 'palm-ui-dialog__panel--compact': props.compact }" :style="panelStyle" tabindex="-1">
      <header class="palm-ui-dialog__header">
        <slot name="header" :close="dismiss" :title="props.title" :title-id="id + '-title'">
          <h2 v-if="props.title" :id="id + '-title'" class="palm-ui-dialog__title">{{ props.title }}</h2>
          <button type="button" class="palm-ui-dialog__close" data-modal-close :aria-label="props.closeLabel">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </slot>
      </header>
      <div class="palm-ui-dialog__body">
        <p v-if="props.description" :id="id + '-description'" class="palm-ui-dialog__description">{{ props.description }}</p>
        <slot :close="dismiss" />
      </div>
      <footer v-if="$slots.footer" class="palm-ui-dialog__footer"><slot name="footer" :close="dismiss" /></footer>
    </section>
  </dialog>
</template>
