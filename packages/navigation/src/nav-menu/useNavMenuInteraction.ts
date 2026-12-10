import { listenOutsideInteraction } from '@palmui/core'
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { NavMenuItem, NavMenuLink, NavMenuProps } from './types.js'
import { effectiveMenuValue, activeMenuRoot, openMenuItem } from '@palmui/navigation'
const selector = 'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]'
export const navFocusables = (host: ParentNode | null) => [...host?.querySelectorAll<HTMLElement>(selector) ?? []].filter(el => !el.closest('[hidden],[inert]') && !!el.getClientRects().length)
export function useNavMenuInteraction(props: Readonly<NavMenuProps>, root: Readonly<Ref<HTMLElement | null>>, popup: Readonly<Ref<HTMLElement | null>>, open: Ref<string | null>, mobileOpen: Ref<boolean>, activeValue: Ref<string | null>, selected: (item: NavMenuLink, event: MouseEvent) => void) {
  const isMobile = shallowRef(false), ready = shallowRef(false), hovered = shallowRef<string | null>(null)
  const openItem = computed(() => openMenuItem(props.items, open.value))
  const effectiveValue = computed(() => effectiveMenuValue(props.items, props.currentPath, activeValue.value))
  const activeRoot = computed(() => activeMenuRoot(props.items, effectiveValue.value))
  const indicatorValue = computed(() => hovered.value ?? openItem.value?.value ?? activeRoot.value?.value ?? null)
  let timer: ReturnType<typeof setTimeout> | undefined, lastClosed = 0, dispose: (() => void) | undefined
  let pendingFocus: 'first' | 'last' | undefined
  const cancel = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined }
  const triggers = () => [...root.value?.querySelectorAll<HTMLElement>('[data-nav-trigger]') ?? []].filter(el => !el.matches(':disabled,[aria-disabled="true"]'))
  const triggerFor = (value: string | null) => triggers().find(el => el.dataset.navTrigger === value)
  function close(restoreFocus = false) { cancel(); pendingFocus = undefined; const value = open.value; open.value = null; hovered.value = null; lastClosed = Date.now(); if (restoreFocus) triggerFor(value)?.focus({ preventScroll: true }) }
  function toggle(item: NavMenuItem) { if (!item.disabled) { cancel(); open.value = open.value === item.value ? null : item.value } }
  function enter(item: NavMenuItem, event: PointerEvent) {
    if (isMobile.value || event.pointerType !== 'mouse') return
    cancel(); if (item.disabled) { hovered.value = null; return }; hovered.value = item.value
    const configuredDelay = Number.isFinite(props.delayDuration) ? Math.max(0, props.delayDuration!) : 150
    const delay = openItem.value || Date.now() - lastClosed < (props.skipDelayDuration ?? 300) ? 0 : configuredDelay
    timer = setTimeout(() => { timer = undefined; if (item.panel) open.value = item.value; else { open.value = null; lastClosed = Date.now(); hovered.value = item.value } }, delay)
  }
  function leaveTrigger(event: PointerEvent) {
    if (isMobile.value || event.pointerType !== 'mouse') return
    const target = event.relatedTarget
    if (target instanceof Element && (root.value?.contains(target) && target.closest('[data-nav-trigger]') || popup.value?.contains(target))) return
    const panel = popup.value
    if (panel?.contains((panel.getRootNode() as Document | ShadowRoot).activeElement)) return
    cancel(); hovered.value = null; timer = setTimeout(() => close(), 150)
  }
  function leave(event: PointerEvent) { if (isMobile.value || event.pointerType !== 'mouse') return; const target = event.relatedTarget; if (target instanceof Element && (root.value?.contains(target) && target.closest('[data-nav-trigger]') || popup.value?.contains(target))) return; const panel = popup.value; if (panel?.contains((panel.getRootNode() as Document | ShadowRoot).activeElement)) return; cancel(); hovered.value = null; timer = setTimeout(() => close(), 150) }
  function flushFocus() { const panel = popup.value; if (!pendingFocus || !panel || panel.ownerDocument.defaultView?.getComputedStyle(panel).visibility !== 'visible' || !panel.getClientRects().length) return; const nodes = navFocusables(panel), node = pendingFocus === 'last' ? nodes.at(-1) : nodes[0]; if (node) { node.focus({ preventScroll: true }); pendingFocus = undefined } }
  async function focusPanel(last = false) { pendingFocus = last ? 'last' : 'first'; await nextTick(); flushFocus() }
  function triggerKey(event: KeyboardEvent, item: NavMenuItem) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    const nodes = triggers(), current = nodes.findIndex(el => el.dataset.navTrigger === item.value)
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const rtl = root.value?.ownerDocument.defaultView?.getComputedStyle(root.value).direction === 'rtl'; const index = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1) + nodes.length) % nodes.length; nodes[index]?.focus(); return }
    if (item.panel && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); cancel(); open.value = item.value; void focusPanel(event.key === 'ArrowUp') }
    else if (event.key === 'Escape') { event.preventDefault(); close(true) }
    else if (event.key === 'Tab' && !event.shiftKey && open.value === item.value && !isMobile.value) { event.preventDefault(); void focusPanel() }
  }
  function panelKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return }
    const nodes = navFocusables(popup.value), index = nodes.indexOf(event.target as HTMLElement)
    if (index < 0 || (event.target as HTMLElement).matches('input,select,textarea')) return
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length; nodes[next]?.focus() }
    else if (event.key === 'Tab' && event.shiftKey && index === 0) { event.preventDefault(); close(true) }
    else if (event.key === 'Tab' && !event.shiftKey && index === nodes.length - 1) {
      event.preventDefault(); const triggerNodes = triggers(), current = triggerNodes.findIndex(el => el.dataset.navTrigger === open.value)
      const next = triggerNodes[current + 1] ?? navFocusables(root.value).find(el => el.closest('[data-nav-actions]')) ?? navFocusables((root.value?.getRootNode() as Document | ShadowRoot | undefined) ?? null).find(el => !root.value?.contains(el) && !!(root.value?.compareDocumentPosition(el)! & Node.DOCUMENT_POSITION_FOLLOWING))
      close(); next?.focus()
    }
  }
  function select(item: NavMenuLink, event: MouseEvent) {
    if (item.disabled) { event.preventDefault(); return }
    // Preserve native link activation and previously canceled events, as
    // the framework-independent navigation binding does.
    if (event.defaultPrevented || (item.href && (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey))) return
    selected(item, event)
    activeValue.value = item.value
    if (item.closeOnSelect !== false) { close(!isMobile.value); mobileOpen.value = false }
  }
  watch(() => props.items, () => { cancel(); if (open.value && !openItem.value) close() })
  onMounted(() => {
    const host = root.value; if (!host) return
    const view = host.ownerDocument.defaultView; if (!view) return
    let stopOutside: (() => void) | undefined
    let outsideTree: Node | undefined
    const syncOutside = () => {
      const tree = host.isConnected ? host.getRootNode() : undefined
      if (tree === outsideTree && stopOutside) return
      stopOutside?.(); stopOutside = undefined; outsideTree = tree
      if (tree) stopOutside = listenOutsideInteraction([host], () => { close(); if (isMobile.value && !props.modal) mobileOpen.value = false })
    }
    const measure = () => {
      syncOutside()
      if (!host.isConnected) return
      const breakpoint = typeof props.mobileBreakpoint === 'number' && Number.isFinite(props.mobileBreakpoint) ? props.mobileBreakpoint : props.mobileBreakpoint === 'lg' ? 1024 : 768
      const next = host.getBoundingClientRect().width < Math.max(0, breakpoint)
      if (ready.value && next !== isMobile.value) { close(); mobileOpen.value = false }
      isMobile.value = next; ready.value = true
    }
    // Changing the responsive markup can resize the observed element. Do
    // not commit layout changes during ResizeObserver delivery (notably in
    // WebKit when a detached menu is inserted into a shadow tree).
    let frame: number | undefined
    let disposed = false
    const scheduleMeasure = () => {
      if (disposed || frame !== undefined) return
      frame = view.requestAnimationFrame(() => { frame = undefined; if (!disposed) measure() })
    }
    const observer = new view.ResizeObserver(scheduleMeasure)
    observer.observe(host); measure()
    const stop = watch(() => props.mobileBreakpoint, measure)
    const stopState = watch([open, mobileOpen], syncOutside, { flush: 'post' })
    dispose = () => {
      disposed = true
      observer.disconnect()
      if (frame !== undefined) view.cancelAnimationFrame(frame)
      frame = undefined
      stopState(); stopOutside?.(); stop()
    }
  })
  onScopeDispose(() => { cancel(); dispose?.() })
  return { isMobile, ready, openItem, activeRoot, indicatorValue, effectiveValue, triggerFor, cancel, close, toggle, enter, leaveTrigger, leave, triggerKey, panelKey, select, flushFocus }
}
