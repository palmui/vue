import { onMounted, onScopeDispose, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { createContentMotion } from '@palmui/navigation'

/** Vue owns reactive slot content; the shared engine owns its animation. */
export function useContentMotion(
  target: MaybeRefOrGetter<HTMLElement | null>,
  value: MaybeRefOrGetter<string>,
  index: MaybeRefOrGetter<number>,
  enabled: MaybeRefOrGetter<boolean>,
  tokenPrefix = 'tabs',
) {
  const animating = shallowRef(false)
  let dispose: (() => void) | undefined
  onMounted(() => {
    const host = toValue(target)?.ownerDocument.body ?? document.body
    const motion = createContentMotion(host, { tokenPrefix, onAnimating: active => { animating.value = active } })
    const stop = watch(
      () => [toValue(target), toValue(value), toValue(index), toValue(enabled)] as const,
      ([element, current, currentIndex, animate]) => motion.update(element, current, currentIndex, animate),
      { immediate: true, flush: 'post' },
    )
    dispose = () => { stop(); motion.destroy() }
  })
  onScopeDispose(() => dispose?.())
  return { animating: readonly(animating) }
}
