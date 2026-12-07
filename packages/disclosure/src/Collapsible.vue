<script setup lang="ts">
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconChevronDown, IconPlus } from '@tabler/icons-vue'
import type { DisclosureHeadingLevel, DisclosureIndicator } from './disclosure.types.js'

const {
  label,
  defaultOpen = false,
  disabled = false,
  animate = true,
  indicator = 'chevron',
  headingLevel,
} = defineProps<{
  label: string
  defaultOpen?: boolean | undefined
  disabled?: boolean | undefined
  animate?: boolean | undefined
  indicator?: DisclosureIndicator | undefined
  headingLevel?: DisclosureHeadingLevel | undefined
}>()
const model = defineModel<boolean | undefined>('open', { default: undefined })
defineSlots<{
  default?(context: { open: boolean }): unknown
  trigger?(context: { open: boolean }): unknown
}>()

const localOpen = shallowRef(defaultOpen)
const open = computed(() => model.value ?? localOpen.value)
const panelId = `palm-ui-disclosure-${useId()}`
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const panel = useTemplateRef<HTMLElement>('panel')

function toggle() {
  if (disabled) return
  const next = !open.value
  localOpen.value = next
  model.value = next
}

watch(open, expanded => {
  const body = panel.value
  if (!expanded && body?.contains(body.ownerDocument.activeElement)) trigger.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="palm-ui-collapsible" :data-open="open || undefined" :data-animate="animate || undefined">
    <component :is="headingLevel ? `h${headingLevel}` : 'div'" class="palm-ui-disclosure__heading">
      <button
        ref="trigger"
        type="button"
        class="palm-ui-disclosure__trigger"
        :aria-expanded="open"
        :aria-controls="panelId"
        :disabled="disabled"
        @click="toggle"
      >
        <span><slot name="trigger" :open="open">{{ label }}</slot></span>
        <span class="palm-ui-disclosure__indicator-frame" aria-hidden="true">
          <component
            :is="indicator === 'plus' ? IconPlus : IconChevronDown"
            class="palm-ui-disclosure__indicator"
            :class="`palm-ui-disclosure__${indicator}`"
            :size="16"
            aria-hidden="true"
          />
        </span>
      </button>
    </component>
    <div :id="panelId" ref="panel" class="palm-ui-disclosure__panel" :inert="!open" :aria-hidden="!open || undefined">
      <div class="palm-ui-disclosure__clip">
        <div class="palm-ui-disclosure__content"><slot :open="open" /></div>
      </div>
    </div>
  </div>
</template>
