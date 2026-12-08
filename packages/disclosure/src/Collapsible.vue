<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconChevronDown, IconPlus } from '@tabler/icons-vue'
import { focusDisclosureTrigger } from '@palmui/disclosure'
import { mayRestoreFocus } from './focus.js'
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
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const panel = useTemplateRef<HTMLElement>('panel')

function toggle(event: MouseEvent) {
  if (disabled || event.defaultPrevented || trigger.value?.matches(':disabled')) return
  const next = !open.value
  localOpen.value = next
  model.value = next
}

watch(open, (expanded, _, onCleanup) => {
  const body = panel.value, host = root.value
  if (expanded || !body || !host) return
  const previousFocus = (body.getRootNode() as Document | ShadowRoot).activeElement
  if (!previousFocus || !body.contains(previousFocus)) return
  let canceled = false
  onCleanup(() => { canceled = true })
  void nextTick(() => {
    if (canceled || open.value || !mayRestoreFocus(host, previousFocus)) return
    const group = host.parentElement?.matches('.palm-ui-accordion') ? host.parentElement : null
    const button = trigger.value
    const fallback = button?.matches(':disabled') && group
      ? group.querySelector<HTMLButtonElement>(':scope > .palm-ui-collapsible > .palm-ui-disclosure__heading > .palm-ui-disclosure__trigger:not(:disabled)')
      : button
    focusDisclosureTrigger(fallback, group ?? host)
  })
})
</script>

<template>
  <div ref="root" class="palm-ui-collapsible" :data-open="open || undefined" :data-animate="animate || undefined">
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
