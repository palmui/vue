import { activeElementInTree, canRestoreFocus, listenOutsideInteraction } from '@palmui/core'
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { NavMenuItem, NavMenuLink, NavMenuProps } from './types.js'
import { effectiveMenuValue, activeMenuRoot, openMenuItem } from '@palmui/navigation'
const controls = 'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)'
const tabStopSelector = `${controls},[tabindex]`
export const navFocusables = (host: ParentNode | null) => [...host?.querySelectorAll<HTMLElement>(`${controls},[tabindex="0"]`) ?? []].filter(el => !el.closest('[hidden],[inert]') && !!el.getClientRects().length)

function isTabStop(element: HTMLElement) {
  return element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[hidden],[inert]') &&
    !!element.getClientRects().length && element.ownerDocument.defaultView?.getComputedStyle(element).visibility === 'visible'
}

export function useNavMenuInteraction(props: Readonly<NavMenuProps>, root: Readonly<Ref<HTMLElement | null>>, popup: Readonly<Ref<HTMLElement | null>>, open: Ref<string | null>, mobileOpen: Ref<boolean>, activeValue: Ref<string | null>, selected: (item: NavMenuLink, event: MouseEvent) => void) {
  const isMobile = shallowRef(false), ready = shallowRef(false), hovered = shallowRef<string | null>(null)
  const openItem = computed(() => openMenuItem(props.items, open.value))
  const effectiveValue = computed(() => effectiveMenuValue(props.items, props.currentPath, activeValue.value))
  const activeRoot = computed(() => activeMenuRoot(props.items, effectiveValue.value))
  const indicatorValue = computed(() => hovered.value ?? openItem.value?.value ?? activeRoot.value?.value ?? null)
  let timer: ReturnType<typeof setTimeout> | undefined, lastClosed = 0, dispose: (() => void) | undefined
  type FocusOwner = { host: HTMLElement; previous: Element | null }
  let pendingFocus: { owner: FocusOwner; value: string; last: boolean } | undefined
  let retired = false, publicationDepth = 0
  // Vue model listeners are synchronous, even when the controlled props
  // they update will not be patched until the next render.
  function publish(action: () => void) {
    publicationDepth++
    try { action() } finally { publicationDepth-- }
  }
  function focusOwner(): FocusOwner | undefined {
    const host = root.value
    return host ? { host, previous: activeElementInTree(host) } : undefined
  }
  function ownsFocus(owner: FocusOwner | undefined) {
    return !retired && !!owner && root.value === owner.host && canRestoreFocus(owner.host, owner.previous ?? undefined)
  }
  const cancel = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined }
  const triggers = () => [...root.value?.querySelectorAll<HTMLElement>('[data-nav-trigger]') ?? []].filter(el => !el.matches(':disabled,[aria-disabled="true"]'))
  const triggerFor = (value: string | null) => triggers().find(el => el.dataset.navTrigger === value)
  function schedule(callback: () => void, delay: number) {
    const host = root.value, expected = open.value
    timer = setTimeout(() => {
      timer = undefined
      if (retired || isMobile.value || !host?.isConnected || root.value !== host || open.value !== expected) return
      callback()
    }, delay)
  }
  function panelFocused() {
    const panel = popup.value
    return !!panel?.contains(activeElementInTree(panel))
  }
  function close(restoreFocus = false) {
    if (retired) return
    publish(() => {
      cancel(); pendingFocus = undefined
      const owner = focusOwner(), value = open.value
      if (value !== null) open.value = null
      hovered.value = null; lastClosed = Date.now()
      // A synchronous update handler can transfer focus or unmount the menu.
      if (restoreFocus && ownsFocus(owner)) triggerFor(value)?.focus({ preventScroll: true })
    })
  }
  function toggle(item: NavMenuItem) {
    if (retired || item.disabled) return
    cancel()
    publish(() => { open.value = open.value === item.value ? null : item.value })
  }
  function enter(item: NavMenuItem, event: PointerEvent) {
    if (isMobile.value || event.pointerType !== 'mouse') return
    cancel(); if (item.disabled) { hovered.value = null; return }; hovered.value = item.value
    const configuredDelay = Number.isFinite(props.delayDuration) ? Math.max(0, props.delayDuration!) : 150
    const delay = openItem.value || Date.now() - lastClosed < (props.skipDelayDuration ?? 300) ? 0 : configuredDelay
    schedule(() => {
      // The item may have been removed or disabled without replacing the array.
      const current = props.items.find(candidate => candidate.value === item.value)
      if (!current || current.disabled || !triggerFor(item.value)) {
        if (hovered.value === item.value) hovered.value = null
        return
      }
      publish(() => {
        if (current.panel) open.value = current.value
        else { open.value = null; lastClosed = Date.now(); hovered.value = current.value }
      })
    }, delay)
  }
  function leave(event: PointerEvent) {
    if (isMobile.value || event.pointerType !== 'mouse') return
    const target = event.relatedTarget
    if (target instanceof Element && (root.value?.contains(target) && target.closest('[data-nav-trigger]') || popup.value?.contains(target))) return
    if (panelFocused()) return
    cancel(); hovered.value = null
    schedule(() => { if (!panelFocused()) close() }, 150)
  }
  const leaveTrigger = leave
  function flushFocus() {
    const request = pendingFocus, panel = popup.value
    if (!request) return
    // A controlled parent can reject or replace the requested panel, or
    // focus another element while the asynchronous positioner is pending.
    if (!ownsFocus(request.owner) || open.value !== request.value || isMobile.value) {
      pendingFocus = undefined
      return
    }
    if (!panel || panel.ownerDocument.defaultView?.getComputedStyle(panel).visibility !== 'visible' || !panel.getClientRects().length) return
    const nodes = navFocusables(panel), node = request.last ? nodes.at(-1) : nodes[0]
    if (node) {
      pendingFocus = undefined
      node.focus({ preventScroll: true })
    }
  }
  function focusPanel(value: string, last = false, openPanel = false) {
    const owner = focusOwner()
    if (!owner || retired) return
    const request = { owner, value, last }
    pendingFocus = request
    if (openPanel) publish(() => { open.value = value })
    void nextTick(() => { if (pendingFocus === request) flushFocus() })
  }
  function triggerKey(event: KeyboardEvent, item: NavMenuItem) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    const nodes = triggers(), current = nodes.findIndex(el => el.dataset.navTrigger === item.value)
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const rtl = root.value?.ownerDocument.defaultView?.getComputedStyle(root.value).direction === 'rtl'; const index = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1) + nodes.length) % nodes.length; nodes[index]?.focus(); return }
    if (item.panel && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); cancel(); focusPanel(item.value, event.key === 'ArrowUp', true) }
    else if (event.key === 'Escape') { event.preventDefault(); close(true) }
    else if (event.key === 'Tab' && !event.shiftKey && open.value === item.value && !isMobile.value) { event.preventDefault(); focusPanel(item.value) }
  }
  function panelKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return }
    const nodes = navFocusables(popup.value)
    const index = nodes.indexOf(event.target as HTMLElement)
    if (index < 0 || (event.target as HTMLElement).matches('input,select,textarea')) return
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length; nodes[next]?.focus() }
    else if (event.key === 'Tab' && event.shiftKey && index === 0) { event.preventDefault(); close(true) }
    else if (event.key === 'Tab' && !event.shiftKey && index === nodes.length - 1) {
      const host = root.value
      if (!host) return
      event.preventDefault()
      const triggerNodes = triggers(), current = triggerNodes.findIndex(el => el.dataset.navTrigger === open.value)
      const actions = host.querySelector('[data-nav-actions]')
      const next = triggerNodes.slice(current + 1).find(isTabStop) ??
        [...actions?.querySelectorAll<HTMLElement>(tabStopSelector) ?? []].find(isTabStop) ??
        [...(host.getRootNode() as Document | ShadowRoot).querySelectorAll<HTMLElement>(tabStopSelector)].find(el =>
          !host.contains(el) && !!(host.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && isTabStop(el))
      const owner = focusOwner()
      publish(() => {
        close()
        if (ownsFocus(owner)) next?.focus()
      })
    }
  }
  function select(item: NavMenuLink, event: MouseEvent) {
    if (retired) return
    if (item.disabled) { event.preventDefault(); return }
    // Preserve native link activation and previously canceled events, as
    // the framework-independent navigation binding does.
    if (event.defaultPrevented || (item.href && (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey))) return
    const owner = focusOwner()
    publish(() => {
      selected(item, event)
      if (retired) return
      activeValue.value = item.value
      if (retired) return
      if (item.closeOnSelect !== false) {
        close(!isMobile.value && ownsFocus(owner))
        if (!retired) mobileOpen.value = false
      }
    })
  }
  // Invalidate queued pointer intent on an authoritative state transition,
  // even when a sequence of transitions ends at its original value.
  watch([open, mobileOpen, isMobile], cancel, { flush: 'sync' })
  // The same reactive array can lose an entry, a panel or an entire root.
  watch(() => props.items, (_, __, onCleanup) => {
    cancel()
    const key = open.value
    if (key === null) return
    const owner = focusOwner(), previous = owner?.previous, panel = popup.value
    const invalid = !openItem.value
    let stale = false
    onCleanup(() => { stale = true })
    if (invalid) close()
    if (!previous || !panel?.contains(previous)) return
    void nextTick(() => {
      if (stale || isMobile.value || !ownsFocus(owner) || (open.value !== null && open.value !== key)) return
      const surviving = !invalid && popup.value === panel ? navFocusables(panel).filter(isTabStop) : []
      const target = surviving.find(node => node === previous) ?? surviving[0] ?? triggerFor(key) ?? triggers().find(isTabStop)
      if (target && !target.matches(':focus')) target.focus({ preventScroll: true })
    })
  }, { deep: true })

  // Only react to an accepted close. Drawer owns its own focus restoration.
  watch(mobileOpen, (shown, _, onCleanup) => {
    if (shown || !isMobile.value) return
    const owner = focusOwner()
    const restore = !props.modal && owner?.previous?.closest('.palm-ui-nav-mobile-inline')
    let stale = false
    onCleanup(() => { stale = true })
    if (open.value !== null) close()
    if (restore && owner?.host.contains(restore)) void nextTick(() => {
      if (!stale && isMobile.value && !mobileOpen.value && ownsFocus(owner)) {
        owner.host.querySelector<HTMLButtonElement>('.palm-ui-nav-menu__toggle')?.focus({ preventScroll: true })
      }
    })
  })
  onMounted(() => {
    const host = root.value; if (!host) return
    const view = host.ownerDocument.defaultView; if (!view) return
    let stopOutside: (() => void) | undefined
    let outsideTree: Node | undefined
    const syncOutside = () => {
      const tree = host.isConnected ? host.getRootNode() : undefined
      if (tree === outsideTree && stopOutside) return
      stopOutside?.(); stopOutside = undefined; outsideTree = tree
      if (tree) stopOutside = listenOutsideInteraction([host], event => {
        // Focus explicitly transferred by a synchronous publication belongs
        // to that action. A second close here would read the stale prop.
        // Independent outside focus and pointer actions still dismiss.
        if (retired || (publicationDepth > 0 && event.type === 'focusin')) return
        publish(() => {
          if (!isMobile.value) close()
          else if (!props.modal && mobileOpen.value) mobileOpen.value = false
        })
      })
    }
    let layoutRevision = 0
    const measure = () => {
      syncOutside()
      if (!host.isConnected) return
      const breakpoint = typeof props.mobileBreakpoint === 'number' && Number.isFinite(props.mobileBreakpoint) ? props.mobileBreakpoint : props.mobileBreakpoint === 'lg' ? 1024 : 768
      // A hidden or otherwise unmeasurable container does not establish a
      // new presentation. Match native ResponsiveNavMenu's width contract.
      const width = host.getBoundingClientRect().width
      if (width <= 0) return
      const next = width < Math.max(0, breakpoint)
      if (ready.value && next !== isMobile.value) {
        const owner = focusOwner()
        const presentation = owner?.previous?.closest(next
          ? '.palm-ui-nav-menu__list,[data-nav-actions],.palm-ui-nav-popover'
          : '.palm-ui-nav-menu__toggle,.palm-ui-nav-mobile-inline,.palm-ui-nav-mobile-drawer')
        const restore = !!presentation && host.contains(presentation)
        const ticket = ++layoutRevision
        publish(() => { close(); if (!retired) mobileOpen.value = false })
        if (retired) return
        isMobile.value = next
        // The disappearing presentation no longer owns focus after Vue's
        // patch. Keep application focus and superseding breakpoint changes.
        if (restore) void nextTick(() => {
          if (ticket !== layoutRevision || isMobile.value !== next || !ownsFocus(owner)) return
          const target = next
            ? host.querySelector<HTMLButtonElement>('.palm-ui-nav-menu__toggle')
            : triggers().find(el => !!el.getClientRects().length)
          target?.focus({ preventScroll: true })
        })
      } else isMobile.value = next
      ready.value = true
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
  onScopeDispose(() => { retired = true; pendingFocus = undefined; cancel(); dispose?.() })
  return { isMobile, ready, openItem, activeRoot, indicatorValue, effectiveValue, triggerFor, cancel, close, toggle, enter, leaveTrigger, leave, triggerKey, panelKey, select, flushFocus }
}
