import { computed, nextTick, onScopeDispose, shallowRef, watch, watchEffect, type Ref } from 'vue'
import { cleanEmail, emailDomain, emailDomains, emailParts, validEmail } from '@palmui/forms/email'
import type { EmailInputProps, EmailInputState } from './types.js'
import { useFormReset } from '@palmui/vue-core'

/** Owns address editing and native form lifecycle; Select owns domain navigation. */
export function useEmailInput(props: Readonly<EmailInputProps>, model: Ref<string>, input: Readonly<Ref<HTMLInputElement | null>>, hidden: Readonly<Ref<HTMLInputElement | null>>) {
  const composed = computed(() => props.variant === 'combined')
  const presets = computed(() => emailDomains(props.domains ?? []))
  const fallback = () => emailDomain(props.defaultDomain ?? '') || presets.value[0] || ''
  const selectedDomain = shallowRef(emailParts(model.value).domain || fallback())
  const initial = { value: model.value, domain: selectedDomain.value }
  // The accepted value is immediate; a controlled v-model prop arrives on the next render.
  const address = shallowRef(model.value)
  const draft = shallowRef(composed.value ? emailParts(model.value).localPart : model.value)
  const composing = shallowRef(false)
  let disposed = false, revision = 0
  let internal: string | undefined
  const options = computed(() => [...new Set([...presets.value, selectedDomain.value].filter(Boolean))].map(domain => ({ value: domain, label: domain })))
  const state = computed<EmailInputState>(() => ({ value: address.value, localPart: emailParts(address.value).localPart, domain: emailParts(address.value).domain || selectedDomain.value, isValid: validEmail(address.value) }))

  function display(value: string): void {
    draft.value = value
    if (input.value && input.value.value !== value) input.value.value = value
  }
  function publish(value: string): void {
    const ticket = ++revision
    address.value = value
    internal = value
    model.value = value
    // @input consumers may requestSubmit synchronously, before Vue patches the DOM.
    if (hidden.value) hidden.value.value = value
    void nextTick(() => {
      if (!disposed && ticket === revision && model.value !== value) { internal = undefined; sync(model.value) }
    })
  }
  function sync(value: string): void {
    address.value = value
    const parts = emailParts(value)
    if (value.includes('@')) selectedDomain.value = parts.domain
    display(composed.value ? parts.localPart : value)
    if (hidden.value) hidden.value.value = value
  }
  function apply(raw: string): void {
    const cleaned = cleanEmail(raw)
    const parts = emailParts(cleaned)
    if (cleaned.includes('@')) selectedDomain.value = emailDomain(parts.domain) || parts.domain
    if (!composed.value) { publish(cleaned); display(cleaned); return }
    const value = parts.localPart ? `${parts.localPart}${selectedDomain.value ? `@${selectedDomain.value}` : ''}` : ''
    publish(value)
    display(parts.localPart)
  }
  function selectDomain(value: unknown): void {
    if (props.disabled || props.readonly || typeof value !== 'string' || !options.value.some(option => option.value === value)) return
    selectedDomain.value = value
    apply(draft.value)
  }
  function completeDomain(domain: string): void {
    if (props.disabled || props.readonly || composed.value || !presets.value.includes(domain)) return
    const { localPart } = emailParts(draft.value)
    const value = `${localPart}@${domain}`
    if (!validEmail(value)) return
    selectedDomain.value = domain
    publish(value)
    display(value)
  }
  watch(model, value => {
    revision++
    if (value !== internal) sync(value)
    internal = undefined
  }, { immediate: true, flush: 'sync' })
  watch(composed, () => display(composed.value ? emailParts(model.value).localPart : model.value))
  watch(presets, () => { if (!model.value && !presets.value.includes(selectedDomain.value)) selectedDomain.value = fallback() })
  watch([() => props.disabled, () => props.readonly], ([disabled, readonly]) => {
    if (disabled || readonly) { composing.value = false; display(composed.value ? emailParts(model.value).localPart : model.value) }
  })
  watchEffect(() => {
    const message = props.disabled || props.readonly ? '' : !address.value ? props.required ? 'Введите email.' : '' : validEmail(address.value) ? '' : 'Введите корректный email.'
    input.value?.setCustomValidity(message)
  }, { flush: 'sync' })
  function onInput(event: Event): void {
    const el = input.value
    if (!el) return
    if (props.disabled || props.readonly) display(composed.value ? emailParts(model.value).localPart : model.value)
    else if (composing.value || (event instanceof InputEvent && event.isComposing)) draft.value = el.value
    else apply(el.value)
  }
  function onCompositionEnd(): void { composing.value = false; onInput(new Event('input')) }
  useFormReset(input, () => {
    selectedDomain.value = initial.domain
    publish(initial.value)
    display(composed.value ? emailParts(initial.value).localPart : initial.value)
  }, () => props.form, {
    state: () => [model.value, address.value, draft.value, selectedDomain.value, composing.value],
    restore: () => { if (!composing.value) display(draft.value); if (hidden.value) hidden.value.value = address.value },
  })
  onScopeDispose(() => { disposed = true })
  return { composed, draft, selectedDomain, presets, options, state, composing, onInput, onCompositionEnd, selectDomain, completeDomain }
}
