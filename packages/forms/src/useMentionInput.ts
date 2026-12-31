import { getCurrentInstance, getCurrentScope, onMounted, shallowReadonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { mountMentionInput, type MentionInputEngine, type MentionInputOptions } from '@palmui/forms';

/** Bind a native editable element after mount. Options are read when the element is mounted. */
export function useMentionInput<O extends MentionInputOptions, T extends MentionInputEngine>(
  element: MaybeRefOrGetter<HTMLElement | null | undefined>,
  create: (element: HTMLElement, options: O) => T,
  options: MaybeRefOrGetter<O>,
) {
  if (!getCurrentInstance()) throw new Error('useMentionInput requires component setup');
  const scope = getCurrentScope();
  const ready = shallowRef(false);
  const instance = shallowRef<T | null>(null);
  watch(() => ready.value ? toValue(element) : null, (target, _, onCleanup) => {
    if (!target || !scope?.active) return;
    const binding = mountMentionInput(target, create, toValue(options));
    // The consumer's factory can dispose the owner before cleanup is registered.
    if (!scope.active) { binding.destroy(); return; }
    onCleanup(() => {
      instance.value = null;
      binding.destroy();
    });
    instance.value = binding.instance;
  }, { flush: 'post' });
  onMounted(() => { ready.value = true; });
  return shallowReadonly(instance);
}
