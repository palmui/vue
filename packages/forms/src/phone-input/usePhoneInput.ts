import { computed, nextTick, onScopeDispose, shallowRef, watch, watchEffect, type Ref } from 'vue'
import { parseDigits, parseIncompletePhoneNumber, type CountryCode } from 'libphonenumber-js/min'
import { maskPhone, phoneCountry, readPhone } from '@palmui/forms/phone'
import type { PhoneInputProps } from './types.js'
import { useFormReset } from '@palmui/vue-core'

/** Owns the editable buffer, digit-based caret, composition and native form lifecycle. */
export function usePhoneInput(props: Readonly<PhoneInputProps>, model: Ref<string>, country: Ref<CountryCode>, input: Readonly<Ref<HTMLInputElement | null>>, hidden: Readonly<Ref<HTMLInputElement | null>>) {
  const initial = { value: model.value, country: country.value }
  const draft = shallowRef('')
  const composing = shallowRef(false)
  let disposed = false, revision = 0
  let internalValue: string | undefined
  const international = computed(() => props.showCallingCode ?? (props.variant === 'plain'))
  const state = shallowRef(readPhone(model.value, phoneCountry(country.value), international.value))

  function display(value: string): void {
    draft.value = value
    if (input.value) input.value.value = value
  }
  function setValue(value: string): void {
    const ticket = ++revision
    internalValue = value
    model.value = value
    void nextTick(() => {
      if (!disposed && ticket === revision && model.value !== value) { internalValue = undefined; sync(model.value) }
    })
  }
  function sync(value: string): void {
    const next = readPhone(value, country.value, international.value)
    state.value = next
    if (value.startsWith('+') && (!props.countries?.length || props.countries.includes(next.country))) country.value = next.country
    display(next.formatted)
  }
  function apply(raw: string, caret?: number): void {
    const unmasked = readPhone(raw, country.value, international.value)
    const next = maskPhone(raw, country.value, international.value)
    const explicitInternational = parseIncompletePhoneNumber(raw).startsWith('+')
    state.value = next
    if (explicitInternational && next.country !== country.value && (!props.countries?.length || props.countries.includes(next.country))) country.value = next.country
    setValue(next.value)
    display(next.formatted)
    if (caret !== undefined) {
      const rawCount = parseDigits(raw.slice(0, caret)).length
      const removed = explicitInternational ? next.callingCode.length - 1 : Math.max(0, parseDigits(raw).length - unmasked.nationalNumber.length)
      const count = Math.max(0, rawCount - removed) + (international.value && next.value ? next.callingCode.length - 1 : 0)
      let index = 0, digits = 0
      while (index < draft.value.length && digits < count) { if (/\d/.test(draft.value[index]!)) digits++; index++ }
      void nextTick(() => { if (!disposed && input.value?.matches(':focus')) input.value.setSelectionRange(index, index) })
    }
  }
  watch(model, value => {
    revision++
    if (value !== internalValue) sync(value)
    internalValue = undefined
  }, { immediate: true, flush: 'sync' })
  watch(country, (value, previous) => {
    if (value === previous) return
    const national = readPhone(model.value, previous, false).nationalNumber
    apply(national)
  }, { flush: 'post' })
  watch(international, () => { state.value = readPhone(model.value, country.value, international.value); display(state.value.formatted) })
  watch([() => props.disabled, () => props.readonly], ([disabled, readonly]) => {
    if (disabled || readonly) { composing.value = false; display(state.value.formatted) }
  }, { flush: 'sync' })
  const validity = computed(() => {
    if (props.disabled || props.readonly || props.validate === false) return ''
    if (!state.value.value) return props.required ? 'Введите номер телефона.' : ''
    if (props.countries?.length && !props.countries.includes(state.value.country)) return 'Страна этого номера недоступна.'
    return state.value.isPossible ? '' : 'Введите полный номер телефона.'
  })
  watchEffect(() => input.value?.setCustomValidity(validity.value), { flush: 'sync' })
  watchEffect(() => { if (hidden.value) hidden.value.value = state.value.value }, { flush: 'sync' })
  function onInput(event: Event): void {
    const el = input.value
    if (!el) return
    if (props.disabled || props.readonly) display(readPhone(model.value, country.value, international.value).formatted)
    else if (composing.value || (event instanceof InputEvent && event.isComposing)) draft.value = el.value
    else apply(el.value, el.selectionStart ?? el.value.length)
  }
  function onBeforeInput(event: InputEvent): void {
    const el = input.value
    if (!el || composing.value || event.isComposing || props.disabled || props.readonly || !event.cancelable) return
    if (event.inputType === 'insertText' && event.data?.length === 1) {
      const start = el.selectionStart ?? el.value.length
      const end = el.selectionEnd ?? start
      const isLeadingPlus = event.data === '+' && start === 0 && !el.value.slice(end).includes('+')
      if (parseDigits(event.data).length !== event.data.length && !isLeadingPlus) { event.preventDefault(); return }
      const candidate = el.value.slice(0, start) + event.data + el.value.slice(end)
      if (readPhone(candidate, country.value, international.value).value !== maskPhone(candidate, country.value, international.value).value) event.preventDefault()
      return
    }
    if (el.selectionStart !== el.selectionEnd) return
    const backward = event.inputType === 'deleteContentBackward'
    if (!backward && event.inputType !== 'deleteContentForward') return
    const caret = el.selectionStart ?? 0
    let index = backward ? caret - 1 : caret
    if (index < 0 || index >= el.value.length || /\d/.test(el.value[index]!)) return
    while (index >= 0 && index < el.value.length && !/\d/.test(el.value[index]!)) index += backward ? -1 : 1
    if (index < 0 || index >= el.value.length) return
    event.preventDefault()
    el.value = el.value.slice(0, index) + el.value.slice(index + 1)
    el.setSelectionRange(backward ? index : caret, backward ? index : caret)
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: event.inputType }))
  }
  function onCompositionEnd(): void { composing.value = false; onInput(new Event('input')) }
  useFormReset(input, () => {
    country.value = initial.country
    state.value = readPhone(initial.value, initial.country, international.value)
    setValue(initial.value)
    display(state.value.formatted)
  }, () => props.form, {
    state: () => [model.value, country.value, state.value, draft.value, composing.value],
    restore: () => { if (!composing.value) display(draft.value); if (hidden.value) hidden.value.value = state.value.value },
  })
  onScopeDispose(() => { disposed = true })
  return { draft, state, international, composing, onInput, onBeforeInput, onCompositionEnd }
}
