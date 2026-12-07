<script setup lang="ts">
import { IconLoader2 as LoaderCircle } from '@tabler/icons-vue'
import { computed, useTemplateRef } from 'vue'
import { isUnderlineButtonEffect, type ButtonProps, type ButtonSlotContext } from './button.types.js'

const { variant = 'primary', size = 'md', tone, effect = 'none', loading = false, disabled = false, ariaDisabled, type = 'button' } = defineProps<ButtonProps>()
defineSlots<{ default?(props: ButtonSlotContext): unknown; leading?(props: ButtonSlotContext): unknown; trailing?(props: ButtonSlotContext): unknown }>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const unavailable = computed(() => disabled || loading || ariaDisabled === true || ariaDisabled === 'true')
function activate(event: MouseEvent) {
  if (unavailable.value) { event.preventDefault(); event.stopPropagation(); return }
  emit('click', event)
}
const activeEffect = computed(() => {
  if (effect === 'none' || (isUnderlineButtonEffect(effect) && (variant !== 'text' || tone))) return undefined
  return effect
})
const button = useTemplateRef<HTMLButtonElement>('button')
defineExpose({ button, focus: (options?: FocusOptions) => button.value?.focus(options), blur: () => button.value?.blur() })
</script>

<template>
  <button ref="button" :type="type" class="palm-ui-button" :class="[tone ? ['palm-ui-button--tone', `palm-ui-tone--${tone}`] : `palm-ui-button--${variant}`, size !== 'md' && `palm-ui-button--${size}`]" :data-effect="activeEffect" :disabled="disabled || loading" :aria-disabled="ariaDisabled === true || ariaDisabled === 'true' ? 'true' : undefined" :aria-busy="loading || undefined" @click="activate">
    <span class="palm-ui-button__content">
      <span v-if="$slots.leading" class="palm-ui-button__icon" aria-hidden="true"><slot name="leading" :loading="loading" :disabled="unavailable" /></span>
      <span v-if="isUnderlineButtonEffect(activeEffect)" class="palm-ui-button__label"><slot :loading="loading" :disabled="unavailable" /></span>
      <slot v-else :loading="loading" :disabled="unavailable" />
      <span v-if="$slots.trailing" class="palm-ui-button__icon" aria-hidden="true"><slot name="trailing" :loading="loading" :disabled="unavailable" /></span>
    </span>
    <LoaderCircle v-if="loading" class="palm-ui-button__loader" :size="16" aria-hidden="true" />
  </button>
</template>

