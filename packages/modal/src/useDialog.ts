import { computed, nextTick, onBeforeUnmount, watch, type Ref } from 'vue';
import { createModalController, mountDialog, type ModalEvent, type ModalOptions, type DialogBinding, type DialogPresentationOptions } from '@palmui/modal';
import { useStoreSnapshot } from '@palmui/vue-core';
import type { DialogSurfaceProps } from './types.js';

export function useDialog(
  props: Readonly<DialogSurfaceProps>,
  model: Ref<boolean>,
  dialog: Readonly<Ref<HTMLDialogElement | null>>,
  panel: Readonly<Ref<HTMLElement | null>>,
  onEvent: (event: ModalEvent) => void,
) {
  let binding: DialogBinding | undefined, disposed = false;
  function controllerOptions(): ModalOptions {
    return {
      persistent: props.persistent, closeOnBackdrop: props.closeOnBackdrop, closeOnEsc: props.closeOnEsc,
      returnFocus: props.returnFocus, beforeClose: props.beforeClose,
      async onOpenChange(open, { signal }) {
        if (disposed || signal.aborted) return false;
        model.value = open;
        await nextTick();
        return !disposed && !signal.aborted && model.value === open;
      },
      onForcedClose({ reason }) {
        if (disposed) return;
        model.value = false;
        // An authoritative owner may reject the native close. Reconcile only
        // native closure; an ancestor's closing subtree cannot retain a child.
        if (reason === 'native') void nextTick(() => {
          if (!disposed && model.value) controller.setOpen(true);
        });
      },
      onEvent,
    };
  }
  function presentationOptions(): DialogPresentationOptions {
    return { lockScroll: props.lockScroll, focusTrap: props.focusTrap, initialFocus: props.initialFocus, returnFocus: props.returnFocus };
  }
  const controller = createModalController({ ...controllerOptions(), initialOpen: model.value });
  const state = useStoreSnapshot(controller);
  const rendered = computed(() => model.value || state.value.open || state.value.phase !== 'closed' || !!props.keepMounted);
  watch(model, open => controller.setOpen(open), { flush: 'sync' });
  watch(() => [props.persistent, props.closeOnBackdrop, props.closeOnEsc, props.returnFocus, props.beforeClose], () => {
    controller.configure(controllerOptions());
  }, { flush: 'sync' });
  watch(() => [props.lockScroll, props.focusTrap, props.initialFocus, props.returnFocus], () => {
    binding?.update(presentationOptions());
  }, { flush: 'sync' });
  watch([dialog, panel], ([element, content], _previous, cleanup) => {
    if (!element || !content || disposed) return;
    const mounted = mountDialog(element, { ...presentationOptions(), controller, panel: content });
    binding = mounted;
    cleanup(() => { if (binding === mounted) binding = undefined; mounted.destroy(); });
  }, { immediate: true, flush: 'post' });
  onBeforeUnmount(() => {
    disposed = true;
    try { binding?.destroy(); } finally { controller.destroy(); }
  });
  return { controller, state, rendered, isOpen: computed(() => model.value) };
}
