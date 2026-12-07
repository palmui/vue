import { nextTick, shallowRef, toValue, watch, type CSSProperties, type MaybeRefOrGetter, type Ref } from 'vue'

/** Keep a painted hairline consistent at fractional browser/display scales. */
export function useControlDivider(target: Readonly<Ref<HTMLElement | null>>, enabled: MaybeRefOrGetter<boolean>, side: 'start' | 'end' = 'end') {
  const style = shallowRef<CSSProperties>({})
  watch([target, () => toValue(enabled)], async ([element, visible], _, onCleanup) => {
    let cancelled = false
    let stop = () => {}
    onCleanup(() => { cancelled = true; stop() })
    style.value = {}
    if (!element || !visible) return
    await nextTick()
    if (cancelled) return
    const view = element.ownerDocument.defaultView
    if (!view) return
    let resolution: MediaQueryList | undefined
    const update = () => {
      if (cancelled || !element.isConnected) return
      const viewport = view.visualViewport
      const ratio = (view.devicePixelRatio || 1) * (viewport?.scale ?? 1)
      const rect = element.getBoundingClientRect()
      // Background painting first snaps the layout edge to CSS pixels.
      const rtl = view.getComputedStyle(element).direction === 'rtl'
      const edge = Math.round((side === 'start') !== rtl ? rect.left : rect.right)
      const origin = viewport?.offsetLeft ?? 0
      const offset = Math.round((Math.round((edge - origin) * ratio) / ratio + origin - edge) * 1e6) / 1e6
      const value = `${offset}px`
      if (style.value['--palm-control-divider-offset'] !== value) style.value = { '--palm-control-divider-offset': value }
    }
    const bindResolution = () => {
      resolution?.removeEventListener('change', resolutionChanged)
      resolution = view.matchMedia(`(resolution: ${view.devicePixelRatio}dppx)`)
      resolution.addEventListener('change', resolutionChanged)
    }
    function resolutionChanged(): void { update(); bindResolution() }
    const observer = view.ResizeObserver ? new view.ResizeObserver(update) : undefined
    observer?.observe(element.parentElement ?? element)
    observer?.observe(element)
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update, { capture: true, passive: true })
    view.visualViewport?.addEventListener('resize', update)
    view.visualViewport?.addEventListener('scroll', update)
    bindResolution()
    update()
    stop = () => {
      observer?.disconnect()
      resolution?.removeEventListener('change', resolutionChanged)
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update, true)
      view.visualViewport?.removeEventListener('resize', update)
      view.visualViewport?.removeEventListener('scroll', update)
    }
  }, { flush: 'post' })
  return style
}


