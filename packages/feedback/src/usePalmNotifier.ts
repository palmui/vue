import { getCurrentInstance, onMounted, onScopeDispose, shallowReadonly, shallowRef } from 'vue';
import { createPalmNotifier, type PalmNotifierEngine } from '@palmui/feedback';

/** Construct and dispose a notifier with its owning Vue component. No DOM access during SSR. */
export function usePalmNotifier<N extends PalmNotifierEngine>(create: () => N) {
  if (!getCurrentInstance()) throw new Error('usePalmNotifier requires component setup');
  const notifier = shallowRef<ReturnType<typeof createPalmNotifier<N>> | null>(null);
  onMounted(() => { notifier.value = createPalmNotifier(create()); });
  onScopeDispose(() => {
    const current = notifier.value;
    notifier.value = null;
    current?.destroy();
  });
  return shallowReadonly(notifier);
}
