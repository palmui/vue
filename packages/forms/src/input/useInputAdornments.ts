import { onMounted, onScopeDispose, shallowRef, toValue, watch, type CSSProperties, type MaybeRefOrGetter } from 'vue'

/** Reserve the actual adornment width without moving or replacing the native control. */
export function useInputAdornments(leading: MaybeRefOrGetter<HTMLElement | null>, trailing: MaybeRefOrGetter<HTMLElement | null>) {
  const style = shallowRef<CSSProperties>({})
  let observer: ResizeObserver | undefined, frame: number | undefined, stop: (() => void) | undefined
  let disposed = false, previousLeading = 0, previousTrailing = 0
  function measure() {
    if (disposed) return
    // Layout widths use the same CSS pixels as input padding, even inside an animated dialog.
    const start = toValue(leading)?.offsetWidth ?? 0, end = toValue(trailing)?.offsetWidth ?? 0
    if (start === previousLeading && end === previousTrailing) return
    previousLeading = start; previousTrailing = end
    style.value = { '--palm-input-leading-width': start ? `${start}px` : undefined, '--palm-input-trailing-width': end ? `${end}px` : undefined }
  }
  function schedule() {
    if (disposed || frame !== undefined) return
    frame = requestAnimationFrame(() => { frame = undefined; measure() })
  }
  onMounted(() => {
    stop = watch([() => toValue(leading), () => toValue(trailing)], () => {
      observer?.disconnect()
      const elements = [toValue(leading), toValue(trailing)].filter((element): element is HTMLElement => !!element)
      if (elements.length) {
        observer ??= new ResizeObserver(schedule)
        for (const element of elements) observer.observe(element)
      }
      measure()
    }, { immediate: true, flush: 'post' })
  })
  onScopeDispose(() => { disposed = true; stop?.(); observer?.disconnect(); if (frame !== undefined) cancelAnimationFrame(frame) })
  return { style }
}
