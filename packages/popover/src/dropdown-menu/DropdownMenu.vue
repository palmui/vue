<script setup lang="ts">
import { IconChevronDown } from '@tabler/icons-vue'
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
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

function focusableItems() {
  return [...(content.value?.querySelectorAll<HTMLButtonElement>('.palm-ui-dropdown-menu__item:not(:disabled)') ?? [])]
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
  if (disabled || element.matches(':disabled, [aria-disabled="true"]') || !element.isConnected || !resolveGroups(element).length) return false
  pendingFocus = focus
  if (anchor.value === element && point.value === position && popup.value?.style.visibility === 'visible') focusInitial()
  point.value = position
  anchor.value = element
  return true
}

function close(restoreFocus = true) {
  const triggerElement = anchor.value
  pendingFocus = undefined
  anchor.value = null
  point.value = null
  if (restoreFocus && triggerElement?.isConnected) triggerElement.focus({ preventScroll: true })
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

watch(anchor, (element, _, onCleanup) => {
  if (!element) return
  const document = element.ownerDocument
  const dismissOutside = (event: Event) => {
    const path = event.composedPath()
    if (anchor.value === element && !path.includes(element) && !(popup.value && path.includes(popup.value))) close(false)
  }
  document.addEventListener('pointerdown', dismissOutside, true)
  document.addEventListener('focusin', dismissOutside, true)
  onCleanup(() => {
    document.removeEventListener('pointerdown', dismissOutside, true)
    document.removeEventListener('focusin', dismissOutside, true)
  })
})

watch(() => disabled || !visibleGroups.value.length, unavailable => {
  if (unavailable) close(false)
})
watch(() => activation, () => close())

watch(
  () => popup.value && visibleGroups.value.map(group => [group.id, group.items.map(item => [item.id, item.disabled])]),
  async () => {
    const panel = popup.value
    const triggerElement = anchor.value
    const document = panel?.ownerDocument
    const previous = document?.activeElement
    if (!panel || !document || !previous || !panel.contains(previous)) return

    // Vue can remove or disable the focused button when it patches the list.
    await nextTick()
    if (popup.value !== panel || anchor.value !== triggerElement) return
    const active = document.activeElement
    if (active !== previous && active !== document.body) return
    const items = focusableItems()
    const target = items.find(item => item === previous) ?? items[0] ?? panel
    if (target !== active) target.focus()
  },
)

function handleMenuKey(event: KeyboardEvent) {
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
  const items = focusableItems()
  if (!items.length) return
  const index = items.findIndex(item => item === event.target)
  const step = event.key === 'ArrowUp' ? -1 : 1
  let next = (index + step + items.length) % items.length
  if (event.key === 'Home') next = 0
  if (event.key === 'End' || (index < 0 && step < 0)) next = items.length - 1
  items[next]?.focus()
}

function select(item: DropdownMenuItem) {
  const triggerElement = anchor.value
  if (!triggerElement || item.disabled) return
  close()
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
              @click="select(item)"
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
