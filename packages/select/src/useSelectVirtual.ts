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
  const measuredMinimum = shallowRef(0)
  let observer: ResizeObserver | undefined
  let disposed = false
  const itemHeight = computed(() => {
    const requested = props.virtualItemHeight ?? 44
    return Math.max(Number.isFinite(requested) && requested > 0 ? requested : 44, measuredMinimum.value)
  })
  const virtualEnabled = computed(() => props.virtual === true && !props.groups?.length && options.value.length > 20)
  function measure(): void {
    const element = list.value
    if (!element) return
    // The first post-render pass can run before popup positioning caps its height.
    // Never expand the window to the full spacer height during that pass.
    const constraint = Number.parseFloat(element.closest<HTMLElement>('.palm-ui-selectbox-dropdown')?.style.maxHeight ?? '')
    viewportHeight.value = Math.min(element.clientHeight || 400, Number.isFinite(constraint) ? constraint : viewportHeight.value)
    const row = element.querySelector<HTMLElement>('.palm-ui-selectbox-option')
    if (row) {
      const style = getComputedStyle(row)
      const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5
      measuredMinimum.value = Math.ceil(lineHeight + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth))
    }
  }
  watch([list, options, () => props.virtualItemHeight], async () => {
    await nextTick()
    if (disposed) return
    observer?.disconnect()
    measure()
    if (list.value) {
      observer ??= new ResizeObserver(measure)
      observer.observe(list.value)
    }
  }, { flush: 'post' })
  onScopeDispose(() => { disposed = true; observer?.disconnect() })
  const virtualScrollData = computed(() => {
    const all = options.value
    if (!virtualEnabled.value) return { visibleOptions: all, offsetY: 0, totalHeight: 0, startIndex: 0, endIndex: all.length }
    const height = itemHeight.value
    const window = virtualWindow(all.length, height, viewportHeight.value, Math.max(0, scrollTop.value - (emptyRow.value ? height : 0)), props.virtualBuffer)
    return { ...window, visibleOptions: all.slice(window.startIndex, window.endIndex) }
  })
  return { virtualEnabled, virtualScrollData, itemHeight }
}
