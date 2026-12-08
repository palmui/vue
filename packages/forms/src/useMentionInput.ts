import { getCurrentInstance, onMounted, shallowReadonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { mountMentionInput, type MentionInputEngine, type MentionInputOptions } from '@palmui/forms';

/** Bind a native editable element after mount. Options are read when the element is mounted. */
export function useMentionInput<O extends MentionInputOptions, T extends MentionInputEngine>(
  element: MaybeRefOrGetter<HTMLElement | null | undefined>,
  create: (element: HTMLElement, options: O) => T,
  options: MaybeRefOrGetter<O>,
) {
  if (!getCurrentInstance()) throw new Error('useMentionInput requires component setup');
  const ready = shallowRef(false);
  const instance = shallowRef<T | null>(null);
  watch(() => ready.value ? toValue(element) : null, (target, _, onCleanup) => {
    if (!target) return;
    const binding = mountMentionInput(target, create, toValue(options));
    onCleanup(() => {
      instance.value = null;
      binding.destroy();
    });
    instance.value = binding.instance;
  }, { flush: 'post' });
  onMounted(() => { ready.value = true; });
  return shallowReadonly(instance);
}
