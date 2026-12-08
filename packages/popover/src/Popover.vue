<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import { IconChevronDown, IconX } from '@tabler/icons-vue'
import { Button, IconButton } from '@palmui/vue-primitives'
import { initialPopupFocus, restorePopupFocus, listenOutside } from '@palmui/popover'
import { disableLeavingControl } from './disableLeavingControl.js'
import { useAnchoredPopover } from './useAnchoredPopover.js'
import type { PopoverContentSlot, PopoverControls, PopoverProps, PopoverTriggerProps, PopoverTriggerSlot } from './popover.types.js'

const { label = 'Открыть панель', title, description, side = 'bottom', align = 'start',
  initialFocus, defaultOpen = false, disabled = false, closeOnOutside = true, showClose = true,
  closeLabel = 'Закрыть панель' } = defineProps<PopoverProps>()
const model = defineModel<boolean | undefined>('open', { default: undefined })
const slots = defineSlots<{
  trigger?(scope: PopoverTriggerSlot): unknown
  title?(scope: PopoverContentSlot): unknown
  description?(scope: PopoverContentSlot): unknown
  default?(scope: PopoverContentSlot): unknown
  footer?(scope: PopoverContentSlot): unknown
}>()
const id = `palm-ui-popover-${useId()}`
const triggerId = `${id}-trigger`
const root = useTemplateRef<HTMLElement>('root')
const panel = useTemplateRef<HTMLElement>('panel')
const content = useTemplateRef<HTMLElement>('content')
const initialOpen = defaultOpen
const open = computed(() => !disabled && (model.value ?? initialOpen))
const hasTitle = computed(() => Boolean(title || slots.title))
const hasDescription = computed(() => Boolean(description || slots.description))
let focusPending = true
let restoreFocus = true

function triggerElement() {
  const host = root.value
  if (!host) return null
  const tree = host.getRootNode()
  const element = 'getElementById' in tree ? (tree as Document | ShadowRoot).getElementById(triggerId) : null
  return host.contains(element) ? element : null
}

function show() {
  if (!disabled && !open.value) model.value = true
}
function close() {
  if (open.value) model.value = false
}
function toggle() {
  if (open.value) close()
  else show()
}
function dismiss() {
  if (!open.value) return
  restoreFocus = false
  close()
  // A controlled parent may reject the requested update.
  void nextTick(() => { restoreFocus = true })
}
function handleTrigger(event: MouseEvent) {
  if (!event.defaultPrevented && !disabled) toggle()
}
function handleKeydown(event: KeyboardEvent) {
  if (!open.value || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  close()
}
function focusOnOpen() {
  const popup = panel.value
  if (!open.value || !focusPending || !popup) return
  focusPending = false
  const target = initialFocus ? initialPopupFocus(popup, initialFocus) : popup
  target.focus({ preventScroll: true })
}

const controls: PopoverControls = { show, close, toggle }
defineExpose(controls)
const triggerProps = computed<PopoverTriggerProps>(() => ({
  id: triggerId, type: 'button', disabled, 'aria-haspopup': 'dialog', 'aria-expanded': open.value,
  'aria-controls': open.value ? id : undefined, onClick: handleTrigger,
}))
const { style, placement } = useAnchoredPopover(panel, content, triggerElement, open, () => align, dismiss, focusOnOpen, undefined, {
  tokenPrefix: 'popover', fitAvailableHeight: true, placement: () => side, scrollBehavior: 'reposition', logicalAlignment: true,
})

watch(open, (visible) => {
  focusPending = visible
  const popup = panel.value
  const focusRoot = popup?.getRootNode() as Document | ShadowRoot | undefined
  if (!visible && !disabled && restoreFocus && popup?.contains(focusRoot?.activeElement ?? null)) restorePopupFocus(triggerElement())
}, { flush: 'sync' })

watch([root, open, () => closeOnOutside], ([host, visible, closeOutside], _, onCleanup) => {
  if (!visible || !host || !closeOutside) return
  onCleanup(listenOutside(host, dismiss))
}, { flush: 'post' })
</script>

<template>
  <div ref="root" class="palm-ui-popover" @keydown="handleKeydown">
    <slot name="trigger" :open="open" :trigger-props="triggerProps" v-bind="controls">
      <Button v-bind="triggerProps" variant="secondary">
        {{ label }}
        <template #trailing><IconChevronDown :size="16" class="palm-ui-popover__chevron" /></template>
      </Button>
    </slot>
    <Transition name="palm-ui-popover-motion" @before-leave="disableLeavingControl">
      <div v-if="open" :id="id" ref="panel" class="palm-ui-popover__panel" popover="manual" role="dialog" tabindex="-1"
        :aria-labelledby="hasTitle ? `${id}-title` : undefined" :aria-label="hasTitle ? undefined : label"
        :aria-describedby="hasDescription ? `${id}-description` : undefined" :data-placement="placement" :style="style">
        <div ref="content" class="palm-ui-popover__content">
          <header v-if="hasTitle || hasDescription || showClose" class="palm-ui-popover__header">
            <div v-if="hasTitle || hasDescription" class="palm-ui-popover__heading">
              <div v-if="hasTitle" :id="`${id}-title`" class="palm-ui-popover__title">
                <slot name="title" :close="close">{{ title }}</slot>
              </div>
              <div v-if="hasDescription" :id="`${id}-description`" class="palm-ui-popover__description">
                <slot name="description" :close="close">{{ description }}</slot>
              </div>
            </div>
            <IconButton v-if="showClose" class="palm-ui-popover__close" :label="closeLabel"
              size="sm" variant="ghost" effect="scale-fill" @click="close">
              <IconX aria-hidden="true" />
            </IconButton>
          </header>
          <div v-if="$slots.default" class="palm-ui-popover__body">
            <slot :close="close" />
          </div>
          <footer v-if="$slots.footer" class="palm-ui-popover__footer">
            <slot name="footer" :close="close" />
          </footer>
        </div>
      </div>
    </Transition>
  </div>
</template>
