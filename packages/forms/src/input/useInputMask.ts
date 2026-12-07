import { computed, nextTick, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import IMask, { type InputMask } from 'imask'
import { limitText, textLimit } from '@palmui/forms/length'
import { useFormReset } from '@palmui/vue-core'

interface MaskProps { mask?: string | undefined; unmask?: boolean | undefined; maxlength?: number | undefined; disabled?: boolean | undefined; readonly?: boolean | undefined; required?: boolean | undefined; form?: string | undefined }
/** Optional pattern adapter. IMask owns caret/editing; Vue owns the public string value. */
export function useInputMask(props: Readonly<MaskProps>, model: Ref<string>, input: Readonly<Ref<HTMLInputElement | null>>, hidden: Readonly<Ref<HTMLInputElement | null>>, emitInput: (event: Event) => void) {
  let instance: InputMask<{ mask: string }> | undefined
  let writing = false, disposed = false, ownsValidity = false
  let resetTask: ReturnType<typeof setTimeout> | undefined
  const initial = model.value
  const enabled = computed(() => !!props.mask)
  const format = (value: string) => {
    if (!props.mask) return value
    const pattern = IMask.createMask({ mask: props.mask })
    if (props.unmask) pattern.unmaskedValue = value
    else pattern.value = value
    return pattern.value
  }
  const draft = shallowRef(format(model.value))
  const initialPattern = props.mask && props.unmask ? IMask.createMask({ mask: props.mask }) : undefined
  if (initialPattern) initialPattern.value = draft.value
  const formValue = shallowRef(initialPattern?.unmaskedValue ?? draft.value)
  function validity() {
    if (!instance && !ownsValidity) return
    const incomplete = instance && ((!instance.unmaskedValue && props.required) || (!!instance.unmaskedValue && !instance.masked.isComplete))
    input.value?.setCustomValidity(!props.disabled && !props.readonly && incomplete ? 'Заполните поле полностью.' : '')
    ownsValidity = !!instance
  }
  function sync(): void {
    writing = true
    if (instance) {
      if (props.unmask) instance.unmaskedValue = model.value
      else instance.value = model.value
      draft.value = instance.value
    } else draft.value = format(model.value)
    if (input.value) input.value.value = draft.value
    formValue.value = instance && props.unmask ? instance.unmaskedValue : draft.value
    if (hidden.value) hidden.value.value = formValue.value
    writing = false
    validity()
  }
  watch([input, () => props.mask], ([element], _, onCleanup) => {
    if (!element || !props.mask) { instance = undefined; sync(); return }
    element.value = format(model.value)
    const mask = IMask(element, { mask: props.mask })
    instance = mask
    mask.on('accept', () => {
      if (writing) return
      if (props.disabled || props.readonly) { sync(); return }
      const accepted = limitText(mask.value, textLimit(props.maxlength), draft.value)
      if (accepted !== mask.value) {
        writing = true
        mask.value = accepted
        writing = false
      }
      draft.value = mask.value
      const value = props.unmask ? mask.unmaskedValue : mask.value
      model.value = value
      formValue.value = value
      if (hidden.value) hidden.value.value = value
      validity()
      void nextTick(() => { if (!disposed && model.value !== value) sync() })
    })
    // Registered after IMask's listener: consumers see the accepted value synchronously.
    const acceptedInput = (event: Event) => { if (!(event instanceof InputEvent && event.isComposing)) emitInput(event) }
    element.addEventListener('input', acceptedInput)
    onCleanup(() => { element.removeEventListener('input', acceptedInput); mask.destroy(); if (instance === mask) instance = undefined })
    sync()
  }, { flush: 'post' })
  watch([model, () => props.unmask, () => props.disabled, () => props.readonly, () => props.required], sync, { flush: 'sync' })
  watch(() => props.unmask, () => {
    if (!instance) return
    model.value = props.unmask ? instance.unmaskedValue : instance.value
    sync()
  })
  useFormReset(input, () => {
    model.value = initial
    sync()
    // A trusted reset-button click can run microtasks before the browser's native
    // reset default action. Reconcile its DOM write with the accepted model afterwards.
    if (resetTask !== undefined) clearTimeout(resetTask)
    resetTask = setTimeout(() => { resetTask = undefined; if (!disposed) sync() }, 0)
  }, () => props.form)
  onScopeDispose(() => { disposed = true; if (resetTask !== undefined) clearTimeout(resetTask) })
  // Native v-model remains responsible for IME in the unmasked path.
  const binding = computed({ get: () => draft.value, set: (value: string) => {
    if (enabled.value) return
    if (props.disabled || props.readonly) { sync(); return }
    const accepted = limitText(value, textLimit(props.maxlength), draft.value)
    draft.value = accepted
    model.value = accepted
    // An unchanged model does not trigger Vue's DOM patch (e.g. repeated excess input).
    if (input.value && input.value.value !== accepted) input.value.value = accepted
    void nextTick(() => { if (!disposed && model.value !== accepted) sync() })
  } })
  return { binding, enabled, formValue }
}
