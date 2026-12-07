import { toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { bindPressRepeat, type PressRepeatBinding } from '@palmui/forms'

/** Vue owns the button; the shared independent binding owns pointer repetition. */
export function usePressRepeat(button: Readonly<Ref<HTMLButtonElement | null>>, disabled: MaybeRefOrGetter<boolean>, repeat: MaybeRefOrGetter<boolean>, step: () => void) {
  let binding: PressRepeatBinding | undefined
  watch(button, (element, _, onCleanup) => {
    if (!element) return
    const mounted = bindPressRepeat(element, { disabled: () => toValue(disabled), repeat: () => toValue(repeat), step })
    binding = mounted
    onCleanup(() => { mounted.destroy(); if (binding === mounted) binding = undefined })
  }, { flush: 'post', immediate: true })
  watch([() => toValue(disabled), () => toValue(repeat)], () => {
    if (toValue(disabled) || !toValue(repeat)) binding?.stop()
  }, { flush: 'sync' })
}
