import { virtualWindow } from '@palmui/select'
import { computed, nextTick, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { NormalizedOption, SelectProps } from './types.js'

/** Owns fixed-row window geometry and measures the minimum height for text zoom. */
export function useSelectVirtual<T extends Record<string, unknown>>(
  props: SelectProps<T>,
  options: Readonly<Ref<NormalizedOption<T>[]>>,
  list: Readonly<Ref<HTMLElement | null>>,
  scrollTop: Ref<number>,
  emptyRow: Readonly<Ref<boolean>>,
) {
  const viewportHeight = shallowRef(400)
  const viewportPaddingTop = shallowRef(0)
  const measuredMinimum = shallowRef(0)
  let observer: ResizeObserver | undefined
  let disposed = false
  let observedRow: HTMLElement | null = null
  let observedLabel: HTMLElement | null = null
  let geometryRevision = 0
  const itemHeight = computed(() => {
    const requested = props.virtualItemHeight ?? 44
    return Math.max(Number.isFinite(requested) && requested > 0 ? requested : 44, measuredMinimum.value)
  })
  const virtualEnabled = computed(() => props.virtual === true && !props.groups?.length && options.value.length > 20)
  function observeVirtualRow() {
    if (!observer) return
    const row = list.value?.querySelector<HTMLElement>('.palm-ui-selectbox-option') ?? null
    if (row === observedRow) return
    if (observedRow) observer.unobserve(observedRow)
    if (observedLabel) observer.unobserve(observedLabel)
    observedRow = row
    observedLabel = row?.querySelector<HTMLElement>('.option-label') ?? null
    if (row) observer.observe(row)
    if (observedLabel) observer.observe(observedLabel)
  }

  function measure(): void {
    const element = list.value
    const view = element?.ownerDocument.defaultView
    if (disposed || !element || !view || !virtualEnabled.value) return
    // The first post-render pass can run before popup positioning caps its height.
    // Never expand the window to the full spacer height during that pass.
    const constraint = Number.parseFloat(element.closest<HTMLElement>('.palm-ui-selectbox-dropdown')?.style.maxHeight ?? '')
    viewportHeight.value = Math.min(element.clientHeight || 400, Number.isFinite(constraint) ? constraint : viewportHeight.value)
    viewportPaddingTop.value = Number.parseFloat(view.getComputedStyle(element).paddingTop) || 0
    const row = element.querySelector<HTMLElement>('.palm-ui-selectbox-option')
    if (!row) return
    const style = view.getComputedStyle(row)
    const pixels = (value: string) => Number.parseFloat(value) || 0
    const lineHeight = pixels(style.lineHeight) || pixels(style.fontSize) * 1.5
    const previous = itemHeight.value
    measuredMinimum.value = Math.ceil(lineHeight + pixels(style.paddingTop) + pixels(style.paddingBottom) + pixels(style.borderTopWidth) + pixels(style.borderBottomWidth))
    const height = itemHeight.value
    if (height === previous) return

    const top = element.scrollTop
    const padding = viewportPaddingTop.value
    const offset = top - padding
    const target = offset > 0 ? padding + offset / previous * height : top
    const ticket = ++geometryRevision
    const currentOptions = options.value
    scrollTop.value = target
    // Update the virtual window first, then scroll its real DOM. A newer
    // user scroll, query, popup alignment or teardown supersedes this work.
    void nextTick(() => {
      if (disposed || geometryRevision !== ticket || list.value !== element || !virtualEnabled.value ||
        options.value !== currentOptions || scrollTop.value !== target) return
      const clampedTop = Math.min(top, Math.max(0, element.scrollHeight - element.clientHeight))
      if (element.scrollTop !== top && element.scrollTop !== clampedTop) {
        scrollTop.value = element.scrollTop
        return
      }
      element.scrollTop = target
      scrollTop.value = element.scrollTop
    })
  }
  const virtualScrollData = computed(() => {
    const all = options.value
    if (!virtualEnabled.value) return { visibleOptions: all, offsetY: 0, totalHeight: 0, startIndex: 0, endIndex: all.length }
    const height = itemHeight.value
    const window = virtualWindow(all.length, height, viewportHeight.value, Math.max(0, scrollTop.value - viewportPaddingTop.value - (emptyRow.value ? height : 0)), props.virtualBuffer)
    return { ...window, visibleOptions: all.slice(window.startIndex, window.endIndex) }
  })
  watch([list, virtualEnabled], ([element, enabled], _, onCleanup) => {
    geometryRevision++
    measuredMinimum.value = 0
    viewportHeight.value = 400
    viewportPaddingTop.value = 0
    if (!element || !enabled) return
    const Observer = element.ownerDocument.defaultView?.ResizeObserver
    const current = Observer ? new Observer(() => { if (observer === current) measure() }) : undefined
    observer = current
    current?.observe(element)
    observeVirtualRow()
    measure()
    onCleanup(() => {
      geometryRevision++
      current?.disconnect()
      if (observer === current) observer = undefined
      observedRow = observedLabel = null
    })
  }, { flush: 'post' })
  // Rebind the measured row only when the virtual window or its data changes.
  watch([options, () => props.virtualItemHeight, () => virtualScrollData.value.startIndex, () => virtualScrollData.value.endIndex], () => {
    if (!virtualEnabled.value || !list.value) return
    observeVirtualRow()
    measure()
  }, { flush: 'post' })
  onScopeDispose(() => { disposed = true; geometryRevision++; observer?.disconnect() })
  return { virtualEnabled, virtualScrollData, itemHeight }
}
