<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, useTemplateRef, watch } from 'vue'
import { IconCheck, IconPlus } from '@tabler/icons-vue'
import { selectedChoices, chooseChip, enabledChoices, choiceTabStop, choiceKey, createChoiceMotion } from '@palmui/choice'
import type { ChoiceChipOption, ChoiceChipsProps, ChoiceChipsValue } from './choice-chips.types.js'

const { options, label, mode = 'multiple', variant = 'solid', disabled = false, animate = true } =
  defineProps<ChoiceChipsProps>()
const model = defineModel<ChoiceChipsValue>({ default: null })
defineSlots<{ icon?(props: { option: ChoiceChipOption; selected: boolean }): unknown }>()

const root = useTemplateRef<HTMLDivElement>('root')
const single = computed(() => mode === 'single')
const selected = computed(() => selectedChoices(model.value, mode))
const enabled = computed(() => enabledChoices(options, disabled))
const tabStop = computed(() => choiceTabStop(options, selected.value, disabled))

function choose(option: ChoiceChipOption) {
  model.value = chooseChip(model.value, option, mode, disabled)
}

function keyboard(event: KeyboardEvent, index: number) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !single.value || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
  const indices = enabled.value
  const position = indices.indexOf(index)
  if (position < 0) return
  event.preventDefault()
  const target = event.currentTarget as HTMLElement
  const rtl = target.ownerDocument.defaultView?.getComputedStyle(target).direction === 'rtl'
  const next = choiceKey(indices, index, event.key, rtl)
  if (next === undefined) return
  const host = root.value
  const destination = host?.querySelectorAll<HTMLButtonElement>(':scope > .palm-ui-choice-chip')[next]
  const option = options[next]!
  choose(option)
  // A controlled parent can veto the proposal, replace an option or move focus.
  // Wait for the accepted selection and tab stop to be rendered.
  void nextTick(() => {
    if (!host || root.value !== host || !host.contains(target) || !target.matches(':focus')) return
    if (!single.value || !selected.value.has(option.value) || destination?.parentElement !== host) return
    if (destination.tabIndex === 0 && !destination.matches(':disabled')) destination.focus()
  })
}

let disposeMotion: (() => void) | undefined
onMounted(() => {
  const host = root.value
  if (!host) return
  const motion = createChoiceMotion<ChoiceChipOption['value']>(host)
  const update = () => {
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.palm-ui-choice-chip')]
    motion.update(options.flatMap((option, index) => {
      const button = buttons[index]
      return button ? [{ value: option.value, button }] : []
    }), selected.value, animate && !disabled)
  }
  update()
  const stop = watch([selected, () => options, () => animate, () => disabled], update, { flush: 'post' })
  disposeMotion = () => { stop(); motion.destroy() }
})
onScopeDispose(() => disposeMotion?.())
</script>

<template>
  <div
    ref="root"
    class="palm-ui-choice-chips"
    :role="single ? 'radiogroup' : 'group'"
    :aria-label="label"
    :aria-disabled="disabled || undefined"
    :data-variant="variant"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      class="palm-ui-choice-chip"
      type="button"
      :role="single ? 'radio' : undefined"
      :aria-checked="single ? selected.has(option.value) : undefined"
      :aria-pressed="single ? undefined : selected.has(option.value)"
      :disabled="disabled || option.disabled"
      :tabindex="single ? (index === tabStop ? 0 : -1) : undefined"
      :data-selected="selected.has(option.value) || undefined"
      @click="!$event.defaultPrevented && choose(option)"
      @keydown="keyboard($event, index)"
    >
      <span v-if="option.icon || $slots.icon" class="palm-ui-choice-chip__icon" aria-hidden="true">
        <slot name="icon" :option="option" :selected="selected.has(option.value)">
          <component :is="option.icon" v-if="option.icon" :size="16" />
        </slot>
      </span>
      <span class="palm-ui-choice-chip__label">{{ option.label }}</span>
      <component
        :is="selected.has(option.value) ? IconCheck : IconPlus"
        v-if="variant !== 'solid'"
        class="palm-ui-choice-chip__mark"
        :size="14"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
