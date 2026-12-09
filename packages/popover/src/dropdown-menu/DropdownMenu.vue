<script setup lang="ts">
import { activeElementInTree, canRestoreFocus, listenOutsideInteraction } from '@palmui/core'
import { menuItems, focusMenuItem, restorePopupFocus, type MenuNavigationKey } from '@palmui/popover'
import { IconChevronDown } from '@tabler/icons-vue'
import { computed, nextTick, onScopeDispose, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../useAnchoredPopover.js'
import { disableLeavingControl } from '../disableLeavingControl.js'
import type { DropdownMenuControls, DropdownMenuItem, DropdownMenuProps } from './types.js'
import { vDropdownMenu } from './vDropdownMenu.js'

const { groups, groupsFor, label = 'Действия', align = 'start', trigger = true, activation = 'click', disabled = false } =
  defineProps<DropdownMenuProps>()
const emit = defineEmits<{ select: [item: DropdownMenuItem, trigger: HTMLElement] }>()
defineSlots<{ trigger?(): unknown; icon?(props: { item: DropdownMenuItem }): unknown }>()

const menuId = `palm-ui-dropdown-${useId()}`
const popup = useTemplateRef<HTMLElement>('popup')
const content = useTemplateRef<HTMLElement>('content')
const anchor = shallowRef<HTMLElement | null>(null)
const point = shallowRef<{ x: number; y: number } | null>(null)
const visible = computed(() => anchor.value !== null)
function resolveGroups(element: HTMLElement | null) {
  return (element && groupsFor ? groupsFor(element) : groups).filter(group => group.items.length)
}
const visibleGroups = computed(() => resolveGroups(anchor.value))
let pendingFocus: 'first' | 'last' | undefined
let revision = 0
let disposed = false
const current = (ticket: number) => !disposed && ticket === revision
const availableTrigger = (element: HTMLElement) => element.isConnected && !element.matches(':disabled, [aria-disabled="true"]')
onScopeDispose(() => { disposed = true; revision++; pendingFocus = undefined })

function focusableItems() {
  return content.value ? menuItems(content.value) : []
}

function focusInitial() {
  if (!pendingFocus) return
  const items = focusableItems()
  const target = pendingFocus === 'last' ? items.at(-1) : items[0]
  pendingFocus = undefined
  const element = target ?? popup.value
  element?.focus()
}

function openMenu(element: HTMLElement, focus: 'first' | 'last', position: typeof point.value) {
  if (disposed || disabled || !availableTrigger(element)) return false
  const ticket = ++revision
  const available = resolveGroups(element)
  if (!current(ticket) || disabled || !availableTrigger(element) || !available.length) return false
  const positioned = anchor.value === element && point.value === position && popup.value?.style.visibility === 'visible'
  pendingFocus = focus
  point.value = position
  anchor.value = element
  // Focus handlers may synchronously close or open another menu. Do not write
  // the old anchor after moving focus.
  if (positioned) focusInitial()
  return !disposed && anchor.value === element
}

function close(restoreFocus = true) {
  if (disposed) return
  const ticket = ++revision
  const triggerElement = anchor.value
  const panel = popup.value
  const previous = panel && activeElementInTree(panel)
  pendingFocus = undefined
  anchor.value = null
  point.value = null
  if (!restoreFocus || !triggerElement || !current(ticket) || !availableTrigger(triggerElement)) return
  const safe = panel && previous && panel.contains(previous)
    ? canRestoreFocus(panel, previous)
    : canRestoreFocus(triggerElement, triggerElement)
  if (safe) restorePopupFocus(triggerElement)
}

const controls: DropdownMenuControls = {
  menuId,
  isOpenFor: element => anchor.value === element,
  open: (element, focus = 'first') => { openMenu(element, focus, null) },
  openAt: (element, position) => openMenu(element, 'first', position),
  contextEnabled: () => activation === 'context',
  close,
}
defineExpose(controls)

const { style, placement } = useAnchoredPopover(
  popup, content, anchor, visible, () => align, () => close(false), focusInitial, undefined,
  { tokenPrefix: 'dropdown-menu', fitAvailableHeight: true, point },
)

watch([anchor, popup], ([element, panel], _, onCleanup) => {
  if (!element?.isConnected || !panel?.isConnected) return
  onCleanup(listenOutsideInteraction([element, panel], () => {
    if (anchor.value === element && popup.value === panel) close(false)
  }))
}, { flush: 'post' })

watch(() => disabled || !visibleGroups.value.length, unavailable => {
  if (unavailable && anchor.value) close(false)
})
watch(() => activation, () => close())

watch(
  () => popup.value && visibleGroups.value.map(group => [group.id, group.items.map(item => [item.id, item.disabled])]),
  async (_, __, onCleanup) => {
    const panel = popup.value
    const triggerElement = anchor.value
    const ticket = revision
    if (!panel) return
    const previous = activeElementInTree(panel)
    if (!previous || !panel.contains(previous)) return
    let cancelled = false
    onCleanup(() => { cancelled = true })

    // Vue can remove or disable the focused button when it patches the list.
    await nextTick()
    if (cancelled || !current(ticket) || popup.value !== panel || anchor.value !== triggerElement ||
      !canRestoreFocus(panel, previous)) return
    const active = activeElementInTree(panel)
    const items = focusableItems()
    const target = items.find(item => item === previous) ?? items[0] ?? panel
    if (target !== active) target.focus()
  },
)

function handleMenuKey(event: KeyboardEvent) {
  if (disposed || !anchor.value || event.defaultPrevented || event.isComposing || event.currentTarget !== popup.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
    return
  }
  if (event.key === 'Tab') {
    close()
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  if (content.value) focusMenuItem(content.value, event.key as MenuNavigationKey)
}

async function select(groupId: string, item: DropdownMenuItem, event: MouseEvent) {
  const triggerElement = anchor.value
  const panel = popup.value
  const button = event.currentTarget as HTMLButtonElement | null
  const ticket = revision
  if (disposed || disabled || !triggerElement || !availableTrigger(triggerElement) || item.disabled ||
    event.defaultPrevented || !panel || !button || !button.isConnected || button.disabled ||
    !panel.contains(button) || button.closest('[hidden], [inert]')) return
  if (!visibleGroups.value.some(group => group.id === groupId && group.items.includes(item)) || !current(ticket)) return
  const descriptor = { ...item }
  const closing = revision + 1
  close()
  // Restoring focus can synchronously schedule parent state/prop changes.
  // Validate the action after Vue has applied them, before emitting it.
  await nextTick()
  if (!current(closing) || anchor.value || disabled || !availableTrigger(triggerElement)) return
  const candidate = resolveGroups(triggerElement).find(group => group.id === groupId)?.items.find(entry => entry.id === descriptor.id)
  if (!current(closing) || anchor.value || disabled || !availableTrigger(triggerElement) || !candidate || candidate.disabled ||
    candidate.label !== descriptor.label || candidate.shortcut !== descriptor.shortcut ||
    candidate.checked !== descriptor.checked || Boolean(candidate.danger) !== Boolean(descriptor.danger) ||
    candidate.icon !== descriptor.icon) return
  emit('select', item, triggerElement)
}
</script>

<template>
  <button
    v-if="trigger"
    v-dropdown-menu="controls"
    :id="`${menuId}-trigger`"
    class="palm-ui-button palm-ui-button--secondary"
    type="button"
    aria-haspopup="menu"
    aria-expanded="false"
    :disabled="disabled || (!groupsFor && !visibleGroups.length)"
  >
    <span class="palm-ui-button__content">
      <slot name="trigger">{{ label }}</slot>
      <IconChevronDown :size="16" aria-hidden="true" />
    </span>
  </button>
  <Transition name="palm-ui-dropdown-motion" @before-leave="disableLeavingControl">
    <div
      v-if="visible"
      :id="menuId"
      ref="popup"
      popover="manual"
      role="menu"
      tabindex="-1"
      :aria-labelledby="anchor?.id || undefined"
      :aria-label="anchor?.id ? undefined : label"
      class="palm-ui-dropdown-menu palm-ui-dropdown-menu--animated"
      :data-placement="placement"
      :style="style"
      @keydown="handleMenuKey"
    >
      <div ref="content" class="palm-ui-dropdown-menu__content" role="presentation">
        <template v-for="(group, index) in visibleGroups" :key="group.id">
          <div v-if="index > 0" class="palm-ui-dropdown-menu__separator" role="separator" />
          <div :role="group.label ? 'group' : 'presentation'" :aria-label="group.label">
            <div v-if="group.label" class="palm-ui-dropdown-menu__heading" aria-hidden="true">{{ group.label }}</div>
            <button
              v-for="item in group.items"
              :key="item.id"
              class="palm-ui-dropdown-menu__item"
              type="button"
              :role="item.checked === undefined ? 'menuitem' : 'menuitemradio'"
              :aria-checked="item.checked"
              tabindex="-1"
              :disabled="item.disabled"
              :data-danger="item.danger || undefined"
              @click="select(group.id, item, $event)"
            >
              <span v-if="item.icon || $slots.icon" class="palm-ui-dropdown-menu__icon" aria-hidden="true">
                <slot name="icon" :item="item"><component :is="item.icon" v-if="item.icon" :size="16" /></slot>
              </span>
              <span class="palm-ui-dropdown-menu__label">{{ item.label }}</span>
              <kbd v-if="item.shortcut" aria-hidden="true">{{ item.shortcut }}</kbd>
            </button>
          </div>
        </template>
      </div>
    </div>
  </Transition>
</template>
