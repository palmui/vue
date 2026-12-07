import { onScopeDispose, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/** Pointer repetition has one owner and releases every listener/timer on cancel. */
export function usePressRepeat(button: Readonly<Ref<HTMLButtonElement | null>>, disabled: MaybeRefOrGetter<boolean>, repeat: MaybeRefOrGetter<boolean>, step: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined, cleanup: (() => void) | undefined
  let skipClick = false, ticks = 0
  function stop() { if (timer !== undefined) clearTimeout(timer); timer = undefined; const release = cleanup; cleanup = undefined; release?.() }
  function schedule(delay: number) {
    timer = setTimeout(() => {
      if (toValue(disabled) || !button.value?.isConnected) { stop(); return }
      step(); ticks++; schedule(Math.max(50, 110 - ticks * 5))
    }, delay)
  }
  function pointerdown(event: PointerEvent) {
    if (toValue(disabled) || !event.isPrimary || event.button !== 0 || event.defaultPrevented) return
    event.preventDefault()
    skipClick = toValue(repeat)
    if (!skipClick) return
    stop(); ticks = 0; step()
    const element = button.value, view = element?.ownerDocument.defaultView
    if (!element || !view) return
    try { element.setPointerCapture(event.pointerId) } catch { /* Synthetic pointers have no native capture target. */ }
    const end = (next: PointerEvent) => { if (next.pointerId === event.pointerId) stop() }
    const move = (next: PointerEvent) => {
      if (next.pointerId !== event.pointerId) return
      const rect = element.getBoundingClientRect()
      if (next.clientX < rect.left || next.clientX > rect.right || next.clientY < rect.top || next.clientY > rect.bottom) stop()
    }
    view.addEventListener('pointerup', end, true); view.addEventListener('pointercancel', end, true)
    view.addEventListener('pointermove', move, true); view.addEventListener('blur', stop)
    const visibility = () => { if (element.ownerDocument.hidden) stop() }
    element.ownerDocument.addEventListener('visibilitychange', visibility)
    cleanup = () => {
      view.removeEventListener('pointerup', end, true); view.removeEventListener('pointercancel', end, true)
      view.removeEventListener('pointermove', move, true); view.removeEventListener('blur', stop)
      element.ownerDocument.removeEventListener('visibilitychange', visibility)
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
    }
    schedule(400)
  }
  function click(event: MouseEvent) {
    if (toValue(disabled)) return
    if (event.detail && skipClick) { skipClick = false; return }
    step()
  }
  watch([() => toValue(disabled), () => toValue(repeat)], () => { if (toValue(disabled) || !toValue(repeat)) stop() }, { flush: 'sync' })
  onScopeDispose(stop)
  return { pointerdown, click, stop }
}
