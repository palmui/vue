<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue'
import { IconMenu2, IconX, IconChevronDown, IconArrowUpRight } from '@tabler/icons-vue'
import { Drawer } from '@palmui/vue-modal'
import NavMenuPanel from './NavMenuPanel.vue'
import NavMenuMobile from './NavMenuMobile.vue'
import { useActiveIndicator } from '../useActiveIndicator.js'
import { useContentMotion } from '../useContentMotion.js'
import { useNavMenuInteraction } from './useNavMenuInteraction.js'
import { useAnchoredPopover } from '@palmui/vue-popover'
import type { NavMenuItem, NavMenuLink, NavMenuProps } from './types.js'
const props = withDefaults(defineProps<NavMenuProps>(), { label: 'Основная навигация', indicator: 'pill', underlineOrigin: 'center', viewport: true, size: 'md', align: 'start', mobileBreakpoint: 'md', delayDuration: 150, skipDelayDuration: 300, modal: true, defaultOpen: null, defaultMobileOpen: false, openLabel: 'Открыть меню', closeLabel: 'Закрыть меню', mobileTitle: 'Меню навигации' })
const value = defineModel<string | null>({ default: null }), openModel = defineModel<string | null>('open'), mobileModel = defineModel<boolean | undefined>('mobileOpen', { default: undefined })
const localOpen = shallowRef<string | null>(props.defaultOpen), localMobile = shallowRef(props.defaultMobileOpen)
const open = computed({ get: () => openModel.value === undefined ? localOpen.value : openModel.value, set: next => { localOpen.value = next; openModel.value = next } })
let closingMobile = false
const mobileOpen = computed({
  get: () => mobileModel.value ?? localMobile.value,
  set(next: boolean) {
    // close() and the focus transfer it triggers can see the same unpatched prop.
    if (!next && closingMobile) return
    closingMobile = !next
    localMobile.value = next
    mobileModel.value = next
    if (!next) void nextTick(() => { closingMobile = false })
  },
})
const emit = defineEmits<{ select: [item: NavMenuLink, event: MouseEvent] }>()
defineSlots<{ brand?(): unknown; actions?(): unknown; trigger?(props: { item: NavMenuItem; open: boolean }): unknown; panel?(props: { item: NavMenuItem; close: () => void }): unknown; item?(props: { item: NavMenuLink }): unknown; 'item-leading'?(props: { item: NavMenuLink }): unknown; 'item-trailing'?(props: { item: NavMenuLink }): unknown; featured?(props: { item: NavMenuLink }): unknown }>()
const id = `palm-ui-nav-${useId()}`
const root = useTemplateRef<HTMLElement>('root'), bar = useTemplateRef<HTMLElement>('bar'), track = useTemplateRef<HTMLElement>('track'), popup = useTemplateRef<HTMLElement>('popup'), content = useTemplateRef<HTMLElement>('content')
const state = useNavMenuInteraction(props, root, popup, open, mobileOpen, value, (item, event) => emit('select', item, event))
const desktopOpen = computed(() => state.ready.value && !state.isMobile.value && !!state.openItem.value)
const revision = computed(() => JSON.stringify([props.items.map(item => [item.value, item.label]), props.indicator, props.size]))
const sharedIndicator = computed(() => props.indicator === 'pill' || props.indicator === 'underline')
const activeTrigger = computed(() => props.indicator === 'underline-reveal' ? state.activeRoot.value?.value : state.indicatorValue.value)
const { position, visible: indicatorVisible } = useActiveIndicator(
  () => sharedIndicator.value && !state.isMobile.value ? track.value : null,
  () => sharedIndicator.value && !state.isMobile.value ? state.triggerFor(state.indicatorValue.value) ?? null : null,
  revision,
  '[data-nav-trigger]',
  true,
)
const markerStyle = computed(() => position.value ? { '--palm-nav-x': `${position.value.x}px`, '--palm-nav-y': `${position.value.y}px`, '--palm-nav-width': `${position.value.width}px`, '--palm-nav-height': `${position.value.height}px` } : undefined)
const anchor = computed(() => props.viewport ? bar.value : state.triggerFor(open.value) ?? null)
const floating = useAnchoredPopover(popup, content, anchor, desktopOpen, () => props.align, () => state.close(), state.flushFocus, open)
const openIndex = computed(() => props.items.findIndex(item => item.value === open.value))
// Shared motion implementation; component aliases preserve the same motion contract.
useContentMotion(content, () => open.value ?? '', openIndex, () => desktopOpen.value, 'nav-menu')
const drawerOpen = computed({ get: () => state.isMobile.value && props.modal && mobileOpen.value, set: next => { mobileOpen.value = next } })
function selectRoot(item: NavMenuItem, event: MouseEvent) { if (item.panel) state.toggle(item); else state.select(item, event) }
function closeMobile() { mobileOpen.value = false }
function inlineEscape(event: KeyboardEvent) {
  if (props.modal || !mobileOpen.value || event.defaultPrevented || event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  closeMobile()
}
defineExpose({
  close() {
    if (state.isMobile.value && mobileOpen.value) closeMobile()
    else state.close()
  },
})
</script>
<template>
  <nav ref="root" class="palm-ui-nav-menu" :class="`palm-ui-nav-menu--${size}`" :aria-label="label" :data-mobile="state.isMobile.value || undefined" :data-indicator="indicator" :data-align="align" :data-underline-origin="underlineOrigin" @pointerleave="state.leave">
    <div ref="bar" class="palm-ui-nav-menu__bar"><div v-if="$slots.brand" class="palm-ui-nav-menu__brand"><slot name="brand" /></div>
      <ul v-show="!state.isMobile.value" ref="track" class="palm-ui-nav-menu__list" @pointerenter="state.cancel"><li v-if="sharedIndicator" v-show="position" class="palm-ui-nav-menu__indicator" :style="markerStyle" :data-indicator-hidden="!indicatorVisible || undefined" aria-hidden="true"></li>
        <li v-for="(item,index) in items" :key="item.value"><component :is="item.panel || !item.href || item.disabled ? 'button' : 'a'" :id="`${id}-trigger-${index}`" :data-nav-trigger="item.value" class="palm-ui-nav-menu__trigger" :class="item.tone === 'danger' && 'palm-ui-nav-entry--danger'" :type="item.panel || !item.href || item.disabled ? 'button' : undefined" :href="!item.panel && !item.disabled ? item.href : undefined" :disabled="item.disabled || undefined" :aria-expanded="item.panel ? state.openItem.value === item : undefined" :aria-controls="item.panel ? `${id}-panel` : undefined" :aria-current="!item.panel && (state.effectiveValue.value === item.value) ? 'page' : undefined" :data-active="activeTrigger === item.value || undefined" :target="item.external ? '_blank' : undefined" :rel="item.external ? 'noopener noreferrer' : undefined" @pointerenter="state.enter(item,$event)" @pointerleave="state.leaveTrigger" @keydown="state.triggerKey($event,item)" @click="selectRoot(item,$event)"><slot name="trigger" :item="item" :open="state.openItem.value === item"><component :is="item.icon" v-if="item.icon" :size="16" aria-hidden="true" />{{ item.label }}<IconChevronDown v-if="item.panel" :size="13" aria-hidden="true" /><IconArrowUpRight v-else-if="item.external" :size="13" aria-hidden="true" /></slot></component></li>
      </ul>
      <div v-if="$slots.actions && !state.isMobile.value" class="palm-ui-nav-menu__actions" data-nav-actions><slot name="actions" /></div>
      <button v-if="state.isMobile.value" type="button" class="palm-ui-nav-menu__toggle" :aria-label="mobileOpen ? closeLabel : openLabel" :aria-expanded="mobileOpen" :aria-controls="`${id}-mobile`" @keydown.esc="inlineEscape" @click="mobileOpen = !mobileOpen"><IconX v-if="mobileOpen" :size="20" aria-hidden="true" /><IconMenu2 v-else :size="20" aria-hidden="true" /></button>
    </div>
    <div v-if="desktopOpen && state.openItem.value" :id="`${id}-panel`" ref="popup" popover="manual" class="palm-ui-nav-popover" role="region" :aria-labelledby="`${id}-trigger-${openIndex}`" :style="floating.style.value" @pointerenter="state.cancel" @pointerleave="state.leave" @keydown="state.panelKey">
      <div ref="content" class="palm-ui-nav-content"><slot name="panel" :item="state.openItem.value" :close="state.close"><NavMenuPanel :item="state.openItem.value" :active-value="state.effectiveValue.value" @select="state.select"><template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template><template v-if="$slots['item-leading']" #leading="scope"><slot name="item-leading" v-bind="scope" /></template><template v-if="$slots['item-trailing']" #trailing="scope"><slot name="item-trailing" v-bind="scope" /></template><template v-if="$slots.featured" #featured="scope"><slot name="featured" v-bind="scope" /></template></NavMenuPanel></slot></div>
    </div>
    <div v-if="state.isMobile.value && !modal && mobileOpen" :id="`${id}-mobile`" class="palm-ui-nav-mobile-inline" @keydown.esc="inlineEscape"><NavMenuMobile :items="items" :active-value="state.effectiveValue.value" :expanded="state.openItem.value?.value ?? null" @toggle="state.toggle" @select="state.select"><template v-if="$slots.panel" #panel="scope"><slot name="panel" :item="scope.item" :close="closeMobile" /></template><template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template><template v-if="$slots['item-leading']" #leading="scope"><slot name="item-leading" v-bind="scope" /></template><template v-if="$slots['item-trailing']" #trailing="scope"><slot name="item-trailing" v-bind="scope" /></template><template v-if="$slots.featured" #featured="scope"><slot name="featured" v-bind="scope" /></template></NavMenuMobile><div v-if="$slots.actions" class="palm-ui-nav-mobile-actions"><slot name="actions" /></div></div>
    <Drawer v-if="state.isMobile.value && modal" v-model="drawerOpen" :title="mobileTitle" :id="`${id}-mobile`" side="right" size="100%" :close-label="closeLabel" class="palm-ui-nav-mobile-drawer"><NavMenuMobile :items="items" :active-value="state.effectiveValue.value" :expanded="state.openItem.value?.value ?? null" @toggle="state.toggle" @select="state.select"><template v-if="$slots.panel" #panel="scope"><slot name="panel" :item="scope.item" :close="closeMobile" /></template><template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template><template v-if="$slots['item-leading']" #leading="scope"><slot name="item-leading" v-bind="scope" /></template><template v-if="$slots['item-trailing']" #trailing="scope"><slot name="item-trailing" v-bind="scope" /></template><template v-if="$slots.featured" #featured="scope"><slot name="featured" v-bind="scope" /></template></NavMenuMobile><div v-if="$slots.actions" class="palm-ui-nav-mobile-actions"><slot name="actions" /></div></Drawer>
  </nav>
</template>
