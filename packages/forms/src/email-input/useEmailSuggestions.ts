import { computed, nextTick, shallowRef, watch, type Ref } from 'vue'
import { emailSuggestions } from '@palmui/forms/email'
import { useSelectPopup } from '@palmui/vue-select'
import type { EmailInputProps } from './types.js'

/** Editable combobox: owns completion navigation; the email controller owns the address. */
export function useEmailSuggestions(
  props: Readonly<EmailInputProps>,
  draft: Readonly<Ref<string>>,
  presets: Readonly<Ref<readonly string[]>>,
  composing: Readonly<Ref<boolean>>,
  anchor: Readonly<Ref<HTMLElement | null>>,
  popup: Readonly<Ref<HTMLElement | null>>,
  complete: (domain: string) => void,
) {
  const enabled = computed(() => props.variant !== 'combined' && props.suggestDomains !== false && presets.value.length > 0)
  const focused = shallowRef(false)
  const dismissed = shallowRef<string | null>(null)
  const highlighted = shallowRef(0)
  const candidates = computed(() => {
    if (!enabled.value || props.disabled || props.readonly || composing.value) return []
    return emailSuggestions(draft.value, presets.value)
  })
  const open = computed(() => focused.value && dismissed.value !== draft.value && candidates.value.length > 0)
  function close(): void { dismissed.value = draft.value }
  function onFocus(): void { focused.value = true; dismissed.value = null }
  function onBlur(): void { focused.value = false; close() }
  function choose(index: number): boolean {
    const item = candidates.value[index]
    if (!open.value || !item) return false
    // Suppress reopening even when this completion is itself another preset's prefix.
    dismissed.value = item.address
    complete(item.domain)
    return true
  }
  function onKeydown(event: KeyboardEvent): boolean {
    if (composing.value || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return false
    if (event.key === 'Tab') { close(); return false }
    if (event.key === 'Escape' && open.value) {
      event.preventDefault(); event.stopPropagation(); close(); return false
    }
    if (event.key === 'Enter' && open.value) {
      event.preventDefault(); event.stopPropagation(); return choose(highlighted.value)
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && candidates.value.length && focused.value) {
      event.preventDefault()
      if (!open.value) { dismissed.value = null; highlighted.value = event.key === 'ArrowUp' ? candidates.value.length - 1 : 0 }
      else highlighted.value = (highlighted.value + (event.key === 'ArrowDown' ? 1 : -1) + candidates.value.length) % candidates.value.length
    }
    return false
  }
  watch(candidates, () => { highlighted.value = 0 })
  watch(draft, (_, previous) => { if (dismissed.value === previous) dismissed.value = null }, { flush: 'sync' })
  const position = useSelectPopup(anchor, open, popup, { fitContent: true, onAnchorHidden: close })
  watch([open, popup], async ([visible, element], _, onCleanup) => {
    if (!visible || !element) return
    let cancelled = false
    const outside = (event: PointerEvent) => {
      const path = event.composedPath()
      if (!path.includes(element) && (!anchor.value || !path.includes(anchor.value))) close()
    }
    const doc = element.ownerDocument
    doc.addEventListener('pointerdown', outside, true)
    onCleanup(() => {
      cancelled = true
      doc.removeEventListener('pointerdown', outside, true)
      if (element.matches(':popover-open')) element.hidePopover()
    })
    await nextTick()
    if (cancelled || !open.value || !element.isConnected) return
    // A manual popover escapes clipped dialog/drawer bodies without moving input focus.
    if (typeof element.showPopover === 'function') element.showPopover()
    else element.removeAttribute('popover')
    position.update()
  }, { flush: 'post' })
  watch([open, highlighted, popup], async () => {
    await nextTick()
    if (!open.value) return
    const list = popup.value?.querySelector<HTMLElement>('[role="listbox"]')
    const row = list?.children[highlighted.value] as HTMLElement | undefined
    if (!list || !row) return
    const bounds = list.getBoundingClientRect(), item = row.getBoundingClientRect()
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom
  }, { flush: 'post' })
  return { enabled, open, candidates, highlighted, style: position.style, placement: position.placement, onFocus, onBlur, onKeydown, choose }
}
