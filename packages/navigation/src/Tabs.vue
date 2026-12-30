<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import type { TabsProps, TabItem } from './tabs/types.js'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { tabStop as resolveTabStop, nextTab, tabRevealTarget, revealHorizontalTarget } from '@palmui/navigation'
import { useActiveIndicator } from './useActiveIndicator.js'
import { useContentMotion } from './useContentMotion.js'

const props = withDefaults(defineProps<TabsProps>(), { variant: 'underline', fullWidth: false, animateContent: true })
const model = defineModel<string>({ required: true })
defineSlots<{ default(props: { value: string }): unknown; tab?(props: { item: TabItem; selected: boolean }): unknown; 'after-list'?(): unknown }>()
const id = `tabs-${useId()}`
const root = useTemplateRef<HTMLElement>('root')
const buttons = useTemplateRef<HTMLButtonElement[]>('buttons')
const activeIndex = computed(() => props.items.findIndex(item => item.value === model.value))
const content = useTemplateRef<HTMLElement>('content')
const panel = useTemplateRef<HTMLElement>('panel')
const { animating } = useContentMotion(content, model, activeIndex, () => props.animateContent)
const tabStop = computed(() => resolveTabStop(props.items, model.value))
const buttonFor = (value: string) => buttons.value?.find(button => button.dataset.value === value) ?? null
const revision = computed(() => JSON.stringify([props.items.map(item => [item.value, item.label, item.disabled]), props.variant, props.size, props.fullWidth]))
const { position } = useActiveIndicator(root, () => buttonFor(model.value), revision, '[role="tab"]', false, tabRevealTarget)
const indicatorStyle = computed(() => position.value ? { '--palm-tabs-x': `${position.value.x}px`, '--palm-tabs-y': `${position.value.y}px`, '--palm-tabs-width': `${position.value.width}px`, '--palm-tabs-height-rect': `${position.value.height}px` } : undefined)
function activate(item: TabItem, event: MouseEvent) {
  if (!event.defaultPrevented && !item.disabled && !(event.currentTarget as HTMLElement).matches(':disabled')) model.value = item.value
}
// Capture the actual focused button before Vue disables, removes or moves
// its keyed DOM node. Selection remains exclusively parent-owned.
watch(() => props.items.map(item => [item.value, item.disabled]), (_, __, onCleanup) => {
  const host = root.value
  if (!host) return
  const active = activeElementInTree(host)
  const previous = buttons.value?.find(button => button === active)
  if (!previous) return
  const key = previous.dataset.value
  let canceled = false, redirected = false
  const scopes = new Set([host.ownerDocument, host.getRootNode()])
  const onFocusIn = () => { if (!canRestoreFocus(host, previous)) redirected = true }
  const dispose = () => { for (const scope of scopes) scope.removeEventListener('focusin', onFocusIn, true) }
  for (const scope of scopes) scope.addEventListener('focusin', onFocusIn, true)
  onCleanup(() => { canceled = true; dispose() })
  void nextTick(() => {
    dispose()
    if (canceled || redirected || root.value !== host || !canRestoreFocus(host, previous)) return
    const surviving = key === undefined ? null : buttonFor(key)
    const usable = surviving && !surviving.matches(':disabled') ? surviving : null
    const stop = resolveTabStop(props.items.map(item => ({ ...item, disabled: item.disabled || !!buttonFor(item.value)?.matches(':disabled') })), model.value)
    const fallback = stop < 0 ? null : buttonFor(props.items[stop]!.value)
    const target = usable ?? fallback
    if (!target) { if (!host.hasAttribute('tabindex')) host.tabIndex = -1; host.focus({ preventScroll: true }); return }
    if (activeElementInTree(host) === target) return
    target.focus({ preventScroll: true })
    if (activeElementInTree(host) === target) {
      const viewport = host.parentElement?.classList.contains('palm-ui-tabs-scroll') ? host.parentElement : host
      revealHorizontalTarget(viewport, target)
    }
  })
})
watch(model, (next, _, onCleanup) => {
  const body = panel.value, host = root.value
  if (!body || !host) return
  const doc = body.ownerDocument, tree = body.getRootNode() as Document | ShadowRoot
  const previousFocus = tree.activeElement
  if (!body.contains(previousFocus)) return
  let canceled = false
  onCleanup(() => { canceled = true })
  void nextTick(() => {
    const active = tree.activeElement
    if (canceled || model.value !== next || !host.isConnected || (active && active !== previousFocus && active !== doc.body)) return
    if (tree !== doc && active === null && doc.activeElement !== doc.body && doc.activeElement !== (tree as ShadowRoot).host && !(doc.activeElement?.contains((tree as ShadowRoot).host))) {
      // A focused outer shadow host may conceal this root; do not steal focus from an unrelated control.
      let outer: Document | ShadowRoot = tree
      while ('host' in outer && outer.activeElement === null) {
        const shadowHost: Element = outer.host
        outer = shadowHost.getRootNode() as Document | ShadowRoot
        if (outer.activeElement && outer.activeElement !== shadowHost && outer.activeElement !== doc.body) return
      }
    }
    const target = buttonFor(next)
    const fallback = target && !target.matches(':disabled') ? target : buttons.value?.find(button => !button.matches(':disabled'))
    if (fallback) fallback.focus({ preventScroll: true })
    else { if (!host.hasAttribute('tabindex')) host.tabIndex = -1; host.focus({ preventScroll: true }) }
  })
})
function onKeydown(event: KeyboardEvent, current: string) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const rtl = (event.currentTarget as Element).ownerDocument.defaultView?.getComputedStyle(event.currentTarget as Element).direction === 'rtl'
  const next = nextTab(props.items.map(item => ({...item, disabled: item.disabled || !!buttonFor(item.value)?.matches(':disabled')})), current, event.key, rtl)
  if (!next) return
  const origin = event.currentTarget as HTMLButtonElement
  model.value = next.value
  // The parent can move focus synchronously during update:modelValue.
  if (origin.matches(':focus')) buttonFor(next.value)?.focus()
}
</script>

<template>
  <div class="tabs-root" :class="props.size && `palm-ui-tabs-size--${props.size}`" :data-full-width="props.fullWidth || undefined">
    <div class="palm-ui-tabs-scroll"><div ref="root" class="palm-ui-tabs" role="tablist" :aria-label="props.label" :data-variant="props.variant">
      <span v-show="position" class="palm-ui-tabs__indicator" :data-disabled="props.items[activeIndex]?.disabled || undefined" :style="indicatorStyle" aria-hidden="true"></span>
      <button v-for="(item, index) in props.items" :id="`${id}-tab-${index}`" :key="item.value" ref="buttons" type="button" class="palm-ui-tab" role="tab" :data-value="item.value" :aria-selected="model === item.value" :aria-controls="`${id}-panel`" :tabindex="index === tabStop ? 0 : -1" :disabled="item.disabled" @click="activate(item, $event)" @keydown="onKeydown($event, item.value)"><slot name="tab" :item="item" :selected="model === item.value"><component :is="item.icon" v-if="item.icon" :size="16" aria-hidden="true" />{{ item.label }}</slot></button>
    </div></div>
    <slot name="after-list" />
    <div v-if="activeIndex >= 0" ref="panel" :id="`${id}-panel`" class="palm-ui-tabpanel" :data-animating="animating || undefined" role="tabpanel" :aria-labelledby="`${id}-tab-${activeIndex}`" tabindex="0"><div ref="content" class="palm-ui-tabs__content"><slot :value="model" /></div></div>
  </div>
</template>
