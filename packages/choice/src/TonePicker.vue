<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { IconCircleHalf2 } from '@tabler/icons-vue'
import { enabledChoices, choiceTabStop, choiceKey } from '@palmui/choice'
import { DEFAULT_TONE_OPTIONS, type TonePickerProps, type TonePickerValue } from './tone-picker/types.js'

const model = defineModel<TonePickerValue>({ default: null })
const props = withDefaults(defineProps<TonePickerProps>(), { label: 'Тон', options: () => DEFAULT_TONE_OPTIONS })
const root = useTemplateRef<HTMLDivElement>('root')
const enabled = computed(() => enabledChoices(props.options, props.disabled))
const tabStop = computed(() => choiceTabStop(props.options, new Set([model.value]), props.disabled) ?? -1)
function choose(index: number) {
  const option = props.options[index]
  if (option && !props.disabled && !props.readonly && !option.disabled) model.value = option.value
}
function keyboard(event: KeyboardEvent, index: number) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  if (props.disabled || props.readonly || !enabled.value.length) return
  const target = event.currentTarget as HTMLElement
  const rtl = target.ownerDocument.defaultView?.getComputedStyle(target).direction === 'rtl'
  const next = choiceKey(enabled.value, index, event.key, rtl)
  if (next === undefined) return
  const host = root.value
  const destination = host?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]
  const proposed = props.options[next]?.value
  choose(next)
  // Focus follows the accepted radio, unless the consumer already moved it.
  void nextTick(() => {
    if (!host || root.value !== host || !target.matches(':focus') || target.parentElement !== host) return
    if (model.value !== proposed || destination?.parentElement !== host || props.readonly) return
    if (destination.tabIndex === 0 && !destination.matches(':disabled')) destination.focus()
  })
}
</script>

<template>
  <div ref="root" class="palm-ui-tone-picker" role="radiogroup" :aria-label="props.label" :aria-disabled="props.disabled || undefined" :aria-readonly="props.readonly || undefined">
    <button v-for="(option, index) in props.options" :key="option.value ?? 'default'" type="button" role="radio" class="palm-ui-tone-picker__option" :aria-label="option.label" :title="option.label" :aria-checked="model === option.value" :disabled="props.disabled || option.disabled" :tabindex="index === tabStop ? 0 : -1" @click="!$event.defaultPrevented && choose(index)" @keydown="keyboard($event, index)">
      <span class="palm-ui-tone-picker__swatch" :class="`palm-ui-tone-picker__swatch--${option.value ?? 'default'}`" aria-hidden="true"><IconCircleHalf2 v-if="option.value === null" :size="20" /><span class="palm-ui-tone-picker__label">{{ option.label }}</span></span>
    </button>
  </div>
</template>
