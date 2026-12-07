import { shallowRef, watchEffect, type ObjectDirective } from 'vue'
import type { DropdownMenuControls } from './types.js'

type Binding = DropdownMenuControls | null | undefined
const attributes = ['aria-haspopup', 'aria-expanded', 'aria-controls'] as const
const triggers = new WeakMap<HTMLElement, { update(value: Binding): void; dispose(): void }>()
let nextTriggerId = 0

export const vDropdownMenu: ObjectDirective<HTMLElement, Binding> = {
  mounted(element, binding) {
    const menu = shallowRef<Binding>(binding.value)
    const original = attributes.map(name => [name, element.getAttribute(name)] as const)
    let generatedId: string | undefined
    let bound = false
    const originalTabIndex = element.getAttribute('tabindex')
    let ownsTabIndex = false
    const contextOnly = binding.modifiers['context-only'] === true
    const context = () => contextOnly || binding.modifiers.context === true || menu.value?.contextEnabled?.() === true
    const restoreTabIndex = () => {
      if (!ownsTabIndex) return
      ownsTabIndex = false
      if (element.getAttribute('tabindex') === '0') element.removeAttribute('tabindex')
    }
    const restore = () => {
      if (!bound) return
      bound = false
      if (generatedId && element.id === generatedId) element.removeAttribute('id')
      for (const [name, value] of original) {
        if (value === null) element.removeAttribute(name)
        else element.setAttribute(name, value)
      }
      restoreTabIndex()
    }
    const stop = watchEffect(() => {
      const target = menu.value
      if (!target) {
        restore()
        return
      }
      bound = true
      if (context() && element.tabIndex < 0 && originalTabIndex === null && !element.hasAttribute('tabindex')) {
        element.tabIndex = 0
        ownsTabIndex = true
      } else if (!context()) restoreTabIndex()
      if (!element.id) {
        generatedId = `${target.menuId}-trigger-${++nextTriggerId}`
        element.id = generatedId
      }
      const expanded = target.isOpenFor(element)
      element.setAttribute('aria-haspopup', 'menu')
      element.setAttribute('aria-expanded', String(expanded))
      if (expanded) element.setAttribute('aria-controls', target.menuId)
      else element.removeAttribute('aria-controls')
    })
    const click = (event: MouseEvent) => {
      const target = menu.value
      if (!target || contextOnly || event.defaultPrevented) return
      if (context()) {
        const control = event.target instanceof Element
          ? event.target.closest('input, textarea, select, a[href], button, [contenteditable="true"]')
          : null
        if (control && control !== element && element.contains(control)) return
        if (!element.ownerDocument.defaultView?.matchMedia('(pointer: coarse)').matches && event.detail !== 0) return
      }
      if (target.isOpenFor(element)) target.close()
      else target.open(element)
    }
    const contextmenu = (event: MouseEvent) => {
      const target = menu.value
      if (!target || !context() || event.defaultPrevented) return
      if (contextOnly && event.target instanceof Element) {
        const nativeTarget = event.target.closest('a[href], input, textarea, select, [contenteditable]:not([contenteditable="false"])')
        if (nativeTarget && nativeTarget !== element && element.contains(nativeTarget)) return
      }
      if (target.openAt?.(element, { x: event.clientX, y: event.clientY })) event.preventDefault()
    }
    const keydown = (event: KeyboardEvent) => {
      const target = menu.value
      if (!target || event.target !== element || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (context() && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
        target.open(element)
        if (!contextOnly || target.isOpenFor(element)) event.preventDefault()
        return
      }
      if (event.key === 'Escape' && target.isOpenFor(element)) {
        event.preventDefault()
        event.stopPropagation()
        target.close()
        return
      }
      if (contextOnly || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
      event.preventDefault()
      target.open(element, event.key === 'ArrowUp' ? 'last' : 'first')
    }
    element.addEventListener('click', click)
    element.addEventListener('contextmenu', contextmenu)
    element.addEventListener('keydown', keydown)
    triggers.set(element, {
      update(value) {
        if (value !== menu.value && menu.value?.isOpenFor(element)) menu.value.close(false)
        menu.value = value
      },
      dispose() {
        stop()
        if (menu.value?.isOpenFor(element)) menu.value.close(false)
        element.removeEventListener('click', click)
        element.removeEventListener('contextmenu', contextmenu)
        element.removeEventListener('keydown', keydown)
        restore()
      },
    })
  },
  updated(element, binding) {
    triggers.get(element)?.update(binding.value)
  },
  beforeUnmount(element) {
    triggers.get(element)?.dispose()
    triggers.delete(element)
  },
}
