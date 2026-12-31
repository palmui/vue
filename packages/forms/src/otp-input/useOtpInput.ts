import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { otpLength, otpCharacters, normalizeOtp, editOtp, createOtpComposition } from '@palmui/forms/otp'
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch, watchEffect, type Ref } from 'vue'
import type { OtpInputProps } from './types.js'
import { useFormReset } from '@palmui/vue-core'

export function useOtpInput(props: Readonly<OtpInputProps>, model: Ref<string>, inputs: Readonly<Ref<HTMLInputElement[] | null>>, hidden: Readonly<Ref<HTMLInputElement | null>>, complete: (value: string) => void) {
  const length = computed(() => otpLength(props.length))
  const characters = (value: string) => otpCharacters(value, props.type)
  const normalize = (value: string) => normalizeOtp(value, length.value, props.type)
  const slots = shallowRef(normalize(model.value))
  const initial = model.value
  const active = shallowRef(0), focused = shallowRef(false)
  const composing = createOtpComposition()
  let disposed = false, accepted: string | undefined, atEnd = false
  const full = computed(() => slots.value.length === length.value && slots.value.every(Boolean))
  const value = computed(() => slots.value.join(''))
  const field = (index: number) => inputs.value?.find(el => Number(el.dataset.index) === index)
  function restoreDOM() {
    inputs.value?.forEach(el => {
      const index = Number(el.dataset.index), char = slots.value[index] ?? ''
      if (!composing.has(index) && el.value !== char) el.value = char
    })
  }
  function focus(index = slots.value.findIndex(char => !char)): void {
    atEnd = false
    active.value = Math.max(0, Math.min(length.value - 1, index < 0 ? length.value - 1 : index))
    const el = field(active.value)
    el?.focus(); el?.select()
  }
  function publish(next: string[]): void {
    const wasFull = full.value, before = value.value
    slots.value = next
    if (before !== value.value) {
      accepted = value.value
      model.value = value.value
    }
    if (hidden.value) hidden.value.value = value.value
    restoreDOM()
    if (!disposed && full.value && (!wasFull || before !== value.value)) complete(value.value)
    void nextTick(() => { if (!disposed && accepted !== undefined && model.value !== accepted) sync(model.value) })
  }
  function edit(raw: string, index: number): void {
    if (props.disabled || props.readonly) { restoreDOM(); return }
    const result = editOtp(slots.value, raw, index, props.type)
    if (!result) { restoreDOM(); return }
    publish(result.slots)
    if (!disposed && !props.disabled && !props.readonly && slots.value.length === result.slots.length && result.slots.every((char, i) => slots.value[i] === char)) {
      focus(result.focusIndex)
      atEnd = result.atEnd
    }
  }
  function onInput(event: Event, index: number) {
    const action = composing.input(index, event as InputEvent)
    if (action === 'edit') edit((event.target as HTMLInputElement).value, index)
    else if (action === 'restore') restoreDOM()
  }
  function paste(event: ClipboardEvent, index: number) {
    if (event.defaultPrevented || !event.clipboardData) return
    event.preventDefault()
    const text = event.clipboardData.getData('text/plain')
    if (text) edit(text, index)
  }
  function keydown(event: KeyboardEvent, index: number) {
    if (event.defaultPrevented || event.isComposing || composing.has(index) || event.ctrlKey || event.metaKey || event.altKey) return
    const target = event.key === 'ArrowLeft' ? index - 1 : event.key === 'ArrowRight' ? index + 1 : event.key === 'Home' ? 0 : event.key === 'End' ? length.value - 1 : undefined
    if (target !== undefined) { event.preventDefault(); focus(target); return }
    if (props.disabled || props.readonly) return
    if (atEnd && index === length.value - 1 && event.key.length === 1) { event.preventDefault(); return }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault()
      if (event.key === 'Backspace' && !slots.value[index]) focus(index - 1)
      else { const next = [...slots.value]; next[index] = ''; publish(next); focus(index) }
    } else if (event.key.length === 1 && !characters(event.key).length) event.preventDefault()
  }
  function sync(raw: string) {
    // External values and resets start a new editing session, even when the
    // last slot remains focused after completing the previous code.
    accepted = undefined
    atEnd = false
    composing.cancel()
    slots.value = normalize(raw)
    active.value = Math.min(active.value, length.value - 1)
    restoreDOM()
  }
  watch(model, raw => { if (raw !== accepted) sync(raw); accepted = undefined }, { flush: 'sync' })
  watch([length, () => props.type], () => {
    const previous = inputs.value?.find(el => activeElementInTree(el) === el)
    // The parent may have declined an earlier truncation.
    sync(model.value)
    if (model.value !== value.value) model.value = value.value
    if (previous) void nextTick(() => {
      const target = field(active.value)
      if (!disposed && !props.disabled && target && canRestoreFocus(target, previous)) focus(active.value)
    })
  })
  watch([() => props.disabled, () => props.readonly], ([disabled, readonly]) => {
    if (disabled || readonly) { composing.cancel(); atEnd = false; restoreDOM() }
  }, { flush: 'sync' })
  watchEffect(() => {
    const unavailable = props.disabled || props.readonly
    const message = unavailable ? '' : !value.value ? props.required ? 'Введите код подтверждения.' : '' : full.value ? '' : `Введите код из ${length.value} символов.`
    field(0)?.setCustomValidity(message)
  }, { flush: 'sync' })
  useFormReset(() => field(0) ?? null, () => {
    sync(initial)
    model.value = initial
    void nextTick(() => { if (!disposed && model.value !== initial) sync(model.value) })
  }, () => props.form, {
    state: () => [model.value, slots.value],
    restore: () => { restoreDOM(); if (hidden.value) hidden.value.value = value.value },
  })
  onMounted(() => { if (props.autofocus && !props.disabled) focus(0) })
  onScopeDispose(() => { disposed = true; composing.cancel() })
  return { length, slots, value, active, focused, focus, activate: (index: number) => { active.value = index; atEnd = false }, onInput, paste, keydown, compositionStart: (index: number) => { if (!props.disabled && !props.readonly) composing.begin(index) }, compositionEnd: (event: CompositionEvent, index: number) => { if (composing.end(index)) edit((event.target as HTMLInputElement).value, index); else restoreDOM() } }
}
