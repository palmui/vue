import { getCurrentInstance, getCurrentScope, onMounted, shallowReadonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { mountPalmAudioPlayer, type AudioViewEngine } from '@palmui/media';

/** Mount a view into an otherwise empty element. The consumer owns the player. */
export function usePalmAudioPlayer<P, O, T extends AudioViewEngine>(
  holder: MaybeRefOrGetter<HTMLElement | null | undefined>,
  player: MaybeRefOrGetter<P>,
  mount: (holder: HTMLElement, player: P, options: O) => T,
  options: MaybeRefOrGetter<O>,
) {
  if (!getCurrentInstance()) throw new Error('usePalmAudioPlayer requires component setup');
  const scope = getCurrentScope();
  const ready = shallowRef(false);
  const view = shallowRef<T | null>(null);
  watch([() => ready.value ? toValue(holder) : null, () => toValue(player), () => toValue(options)], ([target, source, config], _, onCleanup) => {
    if (!target || !scope?.active) return;
    const binding = mountPalmAudioPlayer(target, source, mount, config);
    if (!scope.active) { binding.destroy(); return; }
    onCleanup(() => {
      view.value = null;
      binding.destroy();
    });
    view.value = binding.view;
  }, { flush: 'post' });
  onMounted(() => { ready.value = true; });
  return shallowReadonly(view);
}
