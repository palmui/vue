<script setup lang="ts">
import { IconArrowUpRight, IconCheck } from '@tabler/icons-vue'
import type { NavMenuLink } from './types.js'
const props = defineProps<{ item: NavMenuLink; active?: boolean | undefined }>()
const emit = defineEmits<{ select: [item: NavMenuLink, event: MouseEvent] }>()
defineSlots<{ leading?(props: { item: NavMenuLink }): unknown; default?(props: { item: NavMenuLink }): unknown; trailing?(props: { item: NavMenuLink }): unknown }>()
</script>
<template>
  <component :is="item.href && !item.disabled ? 'a' : 'button'" class="palm-ui-nav-entry" :class="item.tone === 'danger' && 'palm-ui-nav-entry--danger'" :href="!item.disabled ? item.href : undefined" :type="item.href && !item.disabled ? undefined : 'button'" :disabled="item.disabled || undefined" :aria-current="active && item.href ? 'page' : undefined" :aria-pressed="!item.href && item.selected !== undefined ? !!(active || item.selected) : undefined" :data-active="active || item.selected || undefined" :target="item.external ? '_blank' : undefined" :rel="item.external ? 'noopener noreferrer' : undefined" :title="item.external ? 'Откроется в новой вкладке' : undefined" @click="emit('select', props.item, $event)">
    <slot name="leading" :item="item"><component :is="item.icon" v-if="item.icon" class="palm-ui-nav-entry__icon" :size="18" aria-hidden="true" /></slot>
    <span class="palm-ui-nav-entry__copy"><slot :item="item"><span class="palm-ui-nav-entry__title">{{ item.label }}<span v-if="item.badge" class="palm-ui-nav-entry__badge">{{ item.badge }}</span></span><span v-if="item.description" class="palm-ui-nav-entry__description">{{ item.description }}</span></slot></span>
    <slot name="trailing" :item="item"><IconArrowUpRight v-if="item.external" class="palm-ui-nav-entry__external" :size="14" aria-hidden="true" /><IconCheck v-else-if="active || item.selected" :size="15" aria-hidden="true" /><kbd v-else-if="item.shortcut">{{ item.shortcut }}</kbd></slot>
  </component>
</template>
