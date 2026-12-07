<script setup lang="ts">
import { computed } from 'vue'
import { openValues as resolveOpenValues, updateAccordion, nextDisclosureIndex } from '@palmui/disclosure'
import Collapsible from './Collapsible.vue'
import type { AccordionItem, AccordionProps } from './disclosure.types.js'

const { items, variant = 'default', indicator, multiple = false, animate = true, headingLevel = 3 } = defineProps<AccordionProps>()
const model = defineModel<readonly string[]>({ default: () => [] })
defineSlots<{
  trigger?(context: { item: AccordionItem; open: boolean }): unknown
  item?(context: { item: AccordionItem; open: boolean }): unknown
}>()

const activeIndicator = computed(() => indicator ?? (variant === 'plus' ? 'plus' : 'chevron'))
const openValues = computed(() => resolveOpenValues(items, model.value, multiple))

function update(item: AccordionItem, open: boolean) {
  if (item.disabled) return
  model.value = updateAccordion(items, model.value, item.value, open, multiple)
}

function navigate(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
  const host = event.currentTarget as HTMLElement
  const triggers = [...host.querySelectorAll<HTMLButtonElement>(':scope > .palm-ui-collapsible > .palm-ui-disclosure__heading > .palm-ui-disclosure__trigger:not(:disabled)')]
  const index = triggers.findIndex(trigger => trigger === event.target)
  if (index < 0) return
  event.preventDefault()
  const next = nextDisclosureIndex(triggers.length, index, event.key)
  if (next !== undefined) triggers[next]?.focus()
}
</script>

<template>
  <div class="palm-ui-accordion" :data-variant="variant" @keydown="navigate">
    <Collapsible
      v-for="item in items"
      :key="item.value"
      :label="item.label"
      :open="openValues.has(item.value)"
      :disabled="item.disabled"
      :animate="animate"
      :indicator="activeIndicator"
      :heading-level="headingLevel"
      @update:open="update(item, $event === true)"
    >
      <template v-if="$slots.trigger" #trigger="{ open }">
        <slot name="trigger" :item="item" :open="open" />
      </template>
      <template #default="{ open }">
        <slot name="item" :item="item" :open="open">{{ item.content }}</slot>
      </template>
    </Collapsible>
  </div>
</template>
