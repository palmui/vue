import { nextTick, onScopeDispose, shallowRef, toValue, watch, type CSSProperties, type MaybeRefOrGetter } from 'vue'
import { listenToViewport, observeAnchorVisibility, viewportBounds } from '@palmui/core'
import { selectPopupGeometry, type SelectPopupAlignment } from '@palmui/select'

/** Owns viewport listeners and popup anchoring, including the mobile keyboard. */
export function useSelectPopup(anchor: MaybeRefOrGetter<HTMLElement | null>, open: MaybeRefOrGetter<boolean>, popupElement: MaybeRefOrGetter<HTMLElement | null>, options: MaybeRefOrGetter<{ alignSelected?: boolean; fitContent?: boolean; onAnchorHidden?: () => void }> = {}) {
  const style = shallowRef<CSSProperties>({})
  const placement = shallowRef<'bottom' | 'top'>('bottom')
  let observer: ResizeObserver | undefined
  let stop: (() => void) | undefined
  let disposed = false
  let alignment: SelectPopupAlignment | undefined

  function update(): void {
    const element = toValue(anchor)
    const view = element?.ownerDocument.defaultView
    if (disposed || !element || !view || !toValue(open)) return
    const rect = element.getBoundingClientRect()
    const { width, height, top: viewportTop, left: viewportLeft } = viewportBounds(view)
    const config = toValue(options)
    if (config.onAnchorHidden && (rect.bottom <= viewportTop || rect.top >= viewportTop + height || rect.right <= viewportLeft || rect.left >= viewportLeft + width)) {
      config.onAnchorHidden()
      return
    }
    const popup = toValue(popupElement)
    const selected = config.alignSelected && !alignment ? popup?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') : undefined
    const list = popup?.querySelector<HTMLElement>('[role="listbox"]')
    let selectedMetrics: {contentCenter:number;contentHeight:number} | undefined
    if (selected && popup) {
      const row = selected.getBoundingClientRect()
      const menu = popup.getBoundingClientRect()
      selectedMetrics = {
        contentCenter: row.top - menu.top + (list?.scrollTop ?? 0) + row.height / 2,
        contentHeight: list ? popup.offsetHeight - list.clientHeight + list.scrollHeight : popup.scrollHeight,
      }
    }
    const geometry = selectPopupGeometry({
      anchor: rect, viewport: {left:viewportLeft,top:viewportTop,width,height},
      popupWidth: popup?.getBoundingClientRect().width,
      popupHeight: popup && alignment && config.alignSelected && list
        ? popup.offsetHeight - list.clientHeight + list.scrollHeight : popup?.offsetHeight,
      fitContent: config.fitContent, alignSelected: config.alignSelected,
      selected: selectedMetrics, previousAlignment: alignment,
    })
    // Keep the initial alignment intent, not the constraints of a temporary viewport.
    alignment = config.alignSelected ? alignment ?? geometry.alignment : undefined
    placement.value = geometry.placement
    style.value = {
      top: geometry.top + 'px', transform: geometry.transform,
      left: geometry.left + 'px', width: geometry.width + 'px', maxHeight: geometry.maxHeight + 'px',
    }
    if (list && geometry.scrollTop !== undefined) void nextTick(() => {
      if (!disposed && toValue(open) && popup === toValue(popupElement) && list.isConnected) list.scrollTop = geometry.scrollTop!
    })
  }

  function cleanup(): void {
    stop?.()
    stop = undefined
    observer?.disconnect()
    observer = undefined
    alignment = undefined
  }
  watch([() => toValue(open), () => toValue(popupElement), () => toValue(anchor)], async ([visible, popup, element], _, onCleanup) => {
    cleanup()
    let cancelled = false
    onCleanup(() => { cancelled = true; cleanup() })
    if (!visible) { style.value = {}; return }
    const view = element?.ownerDocument.defaultView
    if (!element || !view) return
    await nextTick()
    const isCurrent = () => !cancelled && !disposed && toValue(open) &&
      toValue(anchor) === element && toValue(popupElement) === popup
    if (!isCurrent()) return
    update()
    // Positioning can close the popup and synchronously unmount its owner.
    // Do not install resources after the watcher cleanup has already run.
    if (!isCurrent()) return
    const onScroll = (event: Event) => {
      if (popup && event.composedPath().includes(popup)) return
      update()
    }
    const stopViewport = listenToViewport(view, update, onScroll, update, [element])
    const stopVisibility = observeAnchorVisibility(element, () => {
      if (!cancelled && toValue(open)) toValue(options).onAnchorHidden?.()
    })
    if (view.ResizeObserver) {
      observer = new view.ResizeObserver(update)
      observer.observe(element)
      if (popup) observer.observe(popup)
    }
    stop = () => {
      stopVisibility?.()
      stopViewport()
    }
  }, { flush: 'post' })
  onScopeDispose(() => { disposed = true; cleanup() })
  return { style, placement, update }
}
