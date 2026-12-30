import { computed, nextTick, onBeforeUnmount, shallowRef, watch, watchEffect, type Ref } from 'vue'
import { createCurrencyFormat, currencyCaret, finiteAmount, formatCurrencyNumber, normalizeCurrencyNumber, parseCurrency } from '@palmui/forms/currency'
import type { CurrencyInputProps } from './types.js'
import { stepNumber } from '@palmui/forms/number'
import { useFormReset } from '@palmui/vue-core'

export function useCurrencyInput(props: Readonly<CurrencyInputProps>, model: Ref<number | null>, input: Readonly<Ref<HTMLInputElement | null>>, hidden: Readonly<Ref<HTMLInputElement | null>>) {
  const initial = model.value
  const format = computed(() => createCurrencyFormat(props))
  const draft = shallowRef(''), focused = shallowRef(false), composing = shallowRef(false)
  const min = computed(() => finiteAmount(props.min)), max = computed(() => finiteAmount(props.max))
  const unavailable = computed(() => !!props.disabled || (min.value !== null && max.value !== null && min.value > max.value))
  const blocked = computed(() => unavailable.value || !!props.readonly)
  const step = computed(() => {
    const requested = Number.isFinite(props.step) && props.step! > 0 ? props.step! : 1
    return normalizeCurrencyNumber(requested, format.value) || 10 ** -format.value.precision
  })
  const stepBounds = computed(() => {
    const unit = 10 ** -format.value.precision
    const lower = props.allowNegative === false ? Math.max(0, min.value ?? 0) : min.value
    let low = lower === null ? undefined : normalizeCurrencyNumber(lower, format.value) ?? undefined
    let high = max.value === null ? undefined : normalizeCurrencyNumber(max.value, format.value) ?? undefined
    if (low !== undefined && lower !== null && low < lower) low = stepNumber(low, unit, 1)
    if (high !== undefined && max.value !== null && high > max.value) high = stepNumber(high, unit, -1)
    return { min: low, max: high, invalid: low !== undefined && high !== undefined && low > high }
  })
  const formValue = computed(() => finiteAmount(model.value) === null ? '' : format.value.canonical.format(model.value!))
  let disposed = false, revision = 0, compositionBase = ''
  let before = { start: 0, end: 0 }
  const editing = () => focused.value && !blocked.value
  function write(text: string, start?: number, end = start): void {
    draft.value = text
    const element = input.value
    if (!element) return
    if (element.value !== text) element.value = text
    if (start !== undefined && end !== undefined) element.setSelectionRange(Math.min(start, text.length), Math.min(end, text.length))
  }
  function syncHidden(value: number | null): void { if (hidden.value) hidden.value.value = value === null ? '' : format.value.canonical.format(value) }
  function restore(): void { write(formatCurrencyNumber(model.value, format.value, editing())); syncHidden(finiteAmount(model.value)) }
  function publish(value: number | null): void {
    if (disposed) return
    const ticket = ++revision
    syncHidden(value)
    model.value = value
    void nextTick(() => {
      if (disposed || ticket !== revision) return
      if (finiteAmount(model.value) !== value) restore()
    })
  }
  watch([model, format], ([value, current], previous) => {
    revision++
    const normalized = normalizeCurrencyNumber(value, current)
    const parsed = parseCurrency(draft.value, current)
    const reset = composing.value || previous?.[1] !== current || !editing() || parsed?.value !== normalized
    composing.value = false
    if (reset) write(formatCurrencyNumber(normalized, current, editing()))
    syncHidden(normalized)
    if (value !== normalized) model.value = normalized
  }, { immediate: true, flush: 'sync' })
  watch(blocked, value => { if (value) { revision++; composing.value = false; restore() } }, { flush: 'sync' })
  watch(hidden, () => syncHidden(finiteAmount(model.value)), { flush: 'post' })
  useFormReset(input, () => {
    composing.value = false
    const value = normalizeCurrencyNumber(initial, format.value)
    write(formatCurrencyNumber(value, format.value, editing()))
    publish(value)
  }, () => props.form, {
    state: () => [model.value, draft.value, composing.value, format.value],
    restore: () => { if (!composing.value) write(draft.value); syncHidden(finiteAmount(model.value)) },
  })

  const validation = computed(() => {
    if (blocked.value) return ''
    if (props.error) return props.error
    if (composing.value) return 'Завершите ввод суммы.'
    const parsed = parseCurrency(draft.value, format.value, props.allowNegative !== false)
    if (!parsed || parsed.value === undefined) return 'Введите корректную сумму.'
    if (parsed.value === null) return props.required ? 'Введите сумму.' : ''
    if (min.value !== null && parsed.value < min.value) return `Минимальная сумма: ${min.value}.`
    if (max.value !== null && parsed.value > max.value) return `Максимальная сумма: ${max.value}.`
    return ''
  })
  watchEffect(() => { input.value?.setCustomValidity(validation.value) }, { flush: 'sync' })

  function beforeInput(event: InputEvent): void {
    if (disposed || blocked.value) { event.preventDefault(); return }
    before = { start: input.value?.selectionStart ?? draft.value.length, end: input.value?.selectionEnd ?? draft.value.length }
  }
  function accept(source: string, start: number, end: number): void {
    const parsed = parseCurrency(source, format.value, props.allowNegative !== false)
    if (!parsed) { write(draft.value, before.start, before.end); return }
    const text = !editing() && parsed.value !== undefined ? formatCurrencyNumber(parsed.value, format.value) : parsed.text
    write(text, currencyCaret(source, text, start, format.value), currencyCaret(source, text, end, format.value))
    if (parsed.value !== undefined) publish(parsed.value)
  }
  function onInput(event: Event): void {
    if (disposed) return
    const element = input.value
    if (!element) return
    if (blocked.value) { restore(); return }
    if (composing.value || (event instanceof InputEvent && event.isComposing)) { draft.value = element.value; return }
    let source = element.value
    const start = element.selectionStart ?? source.length, end = element.selectionEnd ?? source.length
    if (event instanceof InputEvent && event.inputType === 'insertText' && (event.data === '.' || event.data === ',')) {
      const index = start - 1
      if (source[index] === event.data) source = source.slice(0, index) + format.value.decimal + source.slice(index + 1)
    }
    accept(source, start, end)
  }
  function commit(): void {
    if (disposed || blocked.value || composing.value) return
    const parsed = parseCurrency(draft.value, format.value, props.allowNegative !== false)
    if (!parsed || parsed.value === undefined) return
    const value = parsed.value
    write(formatCurrencyNumber(value, format.value, editing()))
    publish(value)
  }
  function onFocus(): void {
    if (disposed) return
    const old = draft.value, start = input.value?.selectionStart ?? old.length, end = input.value?.selectionEnd ?? old.length
    focused.value = true
    if (blocked.value) return
    if (old && parseCurrency(old, format.value, props.allowNegative !== false)?.value === undefined) return
    const text = formatCurrencyNumber(model.value, format.value, true)
    write(text, currencyCaret(old, text, start, format.value), currencyCaret(old, text, end, format.value))
  }
  function onBlur(): void {
    focused.value = false
    if (composing.value) { composing.value = false; revision++; restore(); return }
    if (blocked.value) restore(); else commit()
  }
  function onCompositionStart(): void {
    if (disposed || blocked.value) return
    compositionBase = draft.value
    composing.value = true
  }
  function onCompositionEnd(): void {
    if (disposed) return
    if (!composing.value || blocked.value || !focused.value) { composing.value = false; restore(); return }
    const value = input.value?.value ?? ''
    const cursor = input.value?.selectionStart ?? value.length
    composing.value = false
    draft.value = compositionBase
    accept(value, cursor, cursor)
  }
  function nextValue(direction: -1 | 1, large = false): number | null {
    if (stepBounds.value.invalid) return null
    const parsed = parseCurrency(draft.value, format.value, props.allowNegative !== false)
    const current = parsed?.value ?? finiteAmount(model.value) ?? 0
    const customLarge = large && Number.isFinite(props.largeStep) && props.largeStep! > 0
    const amount = customLarge ? normalizeCurrencyNumber(props.largeStep!, format.value) || step.value : step.value
    const next = normalizeCurrencyNumber(stepNumber(current, amount, direction, stepBounds.value.min, stepBounds.value.max, false, large && !customLarge ? 10 : 1), format.value)
    if (next === null || parseCurrency(formatCurrencyNumber(next, format.value, true), format.value, props.allowNegative !== false)?.value !== next) return null
    return next
  }
  const decreaseDisabled = computed(() => blocked.value || composing.value || nextValue(-1) === null || nextValue(-1) === parseCurrency(draft.value, format.value)?.value)
  const increaseDisabled = computed(() => blocked.value || composing.value || nextValue(1) === null || nextValue(1) === parseCurrency(draft.value, format.value)?.value)
  function move(direction: -1 | 1, large = false): boolean {
    if (disposed || !input.value || blocked.value || composing.value) return false
    const next = nextValue(direction, large)
    if (next === null || next === parseCurrency(draft.value, format.value)?.value) return false
    write(formatCurrencyNumber(next, format.value, editing()))
    publish(next)
    return true
  }
  function onStepKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || blocked.value || composing.value || stepBounds.value.invalid || event.ctrlKey || event.metaKey || event.altKey) return
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) {
      event.preventDefault(); move(event.key === 'ArrowUp' || event.key === 'PageUp' ? 1 : -1, event.shiftKey || event.key.startsWith('Page'))
    } else if (!event.shiftKey && ((event.key === 'Home' && stepBounds.value.min !== undefined) || (event.key === 'End' && stepBounds.value.max !== undefined))) {
      event.preventDefault()
      const value = event.key === 'Home' ? stepBounds.value.min! : stepBounds.value.max!
      write(formatCurrencyNumber(value, format.value, editing())); publish(value)
    }
  }
  onBeforeUnmount(() => { disposed = true; revision++ })
  return { format, draft, formValue, composing, unavailable, stepBounds, beforeInput, onInput, onFocus, onBlur, onCompositionStart, onCompositionEnd, commit, decreaseDisabled, increaseDisabled, move, onStepKeydown }
}
