<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { IconArrowsUpDown } from '@tabler/icons-vue'
import { IconButton } from '@palmui/vue-primitives'
import { swapPanelOrder } from '@palmui/disclosure'
import { mayRestoreFocus } from './focus.js'

const { label = 'Поменять поля местами', disabled = false, animate = true } = defineProps<{
  label?: string
  disabled?: boolean
  animate?: boolean
}>()
const swapped = defineModel<boolean>('swapped', { default: false })
defineSlots<{ first(): unknown; second(): unknown }>()
const panel = useTemplateRef<ComponentPublicInstance>('panel')

const order = computed(() => swapPanelOrder(swapped.value))

// Removing the transition rule alone can leave a running CSS transform alive.
// Only retire the group's own moves and icon rotation, never slotted content.
function stopMotion() {
  const root = panel.value?.$el as HTMLElement | undefined
  if (!root) return
  const elements = root.querySelectorAll(':scope > .palm-ui-swap-panel-move, :scope > .palm-ui-swap-panel__action .palm-ui-swap-panel__icon')
  for (const element of elements) {
    for (const animation of element.getAnimations?.() ?? []) {
      if ('transitionProperty' in animation && animation.transitionProperty === 'transform') animation.cancel()
    }
  }
}

let preference: MediaQueryList | undefined
function motionChanged() {
  if (!animate || preference?.matches) stopMotion()
}
onMounted(() => {
  const root = panel.value?.$el as HTMLElement | undefined
  preference = root?.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')
  preference?.addEventListener('change', motionChanged)
})
onScopeDispose(() => preference?.removeEventListener('change', motionChanged))
watch(() => animate, motionChanged)

watch(swapped, (_, __, onCleanup) => {
  const root = panel.value?.$el as HTMLElement | undefined
  if (!root) return
  const focused = (root.getRootNode() as Document | ShadowRoot).activeElement
  if (!focused || typeof (focused as HTMLElement).focus !== 'function' || !root.contains(focused)) return

  // Reordering keyed DOM nodes can drop focus even when Vue reuses the node.
  let cancelled = false
  onCleanup(() => { cancelled = true })
  void nextTick(() => {
    if (!cancelled && focused.isConnected && root.contains(focused) && mayRestoreFocus(root, focused) && (root.getRootNode() as Document | ShadowRoot).activeElement !== focused) {
      (focused as HTMLElement).focus({ preventScroll: true })
    }
  })
})
</script>

<template>
  <TransitionGroup
    ref="panel"
    tag="div"
    name="palm-ui-swap-panel"
    class="palm-ui-swap-panel"
    :data-swapped="swapped || undefined"
    :data-animate="animate || undefined"
  >
    <div
      v-for="part in order"
      :key="part"
      :class="part === 'action' ? 'palm-ui-swap-panel__action' : 'palm-ui-swap-panel__row'"
    >
      <IconButton
        v-if="part === 'action'"
        :label="label"
        :disabled="disabled"
        :aria-pressed="swapped"
        variant="secondary"
        type="button"
        @click="!$event.defaultPrevented && (swapped = !swapped)"
      >
        <IconArrowsUpDown class="palm-ui-swap-panel__icon" :size="18" />
      </IconButton>
      <slot v-else :name="part" />
    </div>
  </TransitionGroup>
</template>
