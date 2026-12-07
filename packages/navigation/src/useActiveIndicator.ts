import { onMounted, onScopeDispose, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

import { measureIndicatorRect, type IndicatorRect } from '@palmui/navigation'
/** Measures only on layout/selection changes. CSS owns every animation frame. */
export function useActiveIndicator(
  track: MaybeRefOrGetter<HTMLElement | null>,
  selected: MaybeRefOrGetter<HTMLElement | null>,
  revision: MaybeRefOrGetter<unknown> = undefined,
  selector = '[role="tab"]',
) {
  const position = shallowRef<IndicatorRect | null>(null)
  let stop: (() => void) | undefined
  onMounted(() => {
    stop = watch(() => [toValue(track), toValue(selected), toValue(revision)] as const, ([host, button], _, onCleanup) => {
      if (!host || !button) { position.value = null; return }
      const view = host.ownerDocument.defaultView
      if (!view) return
      let frame: number | undefined
      const update = () => {
        frame = undefined
        const next = measureIndicatorRect(host, button)
        if (!next) { position.value = null; return }
        const previous = position.value
        if (!previous || Object.keys(next).some(key => Math.abs(next[key as keyof IndicatorRect] - previous[key as keyof IndicatorRect]) > .1)) position.value = next
        const viewport = host.parentElement
        if (viewport && viewport.scrollWidth > viewport.clientWidth) {
          if (next.x < viewport.scrollLeft) viewport.scrollLeft = next.x
          else if (next.x + next.width > viewport.scrollLeft + viewport.clientWidth) viewport.scrollLeft = next.x + next.width - viewport.clientWidth
        }
      }
      const schedule = () => { if (frame === undefined) frame = view.requestAnimationFrame(update) }
      update()
      const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule)
      observer?.observe(host)
      if (host.parentElement) observer?.observe(host.parentElement)
      host.querySelectorAll(selector).forEach(tab => observer?.observe(tab))
      if (!observer) view.addEventListener('resize', schedule)
      onCleanup(() => { observer?.disconnect(); view.removeEventListener('resize', schedule); if (frame !== undefined) view.cancelAnimationFrame(frame) })
    }, { immediate: true, flush: 'post' })
  })
  onScopeDispose(() => stop?.())
  return { position: readonly(position) }
}
