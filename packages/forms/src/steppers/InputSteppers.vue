<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import { IconMinus, IconPlus, IconChevronUp, IconChevronDown } from '@tabler/icons-vue'
import InputStepperButton from './InputStepperButton.vue'
import type { StepperClass, StepperStyle } from './types.js'
defineOptions({ inheritAttrs: false })
const props = defineProps<{ variant: StepperStyle; decreaseDisabled: boolean; increaseDisabled: boolean; decrementLabel: string; incrementLabel: string; holdToRepeat: boolean; decrementClass?: StepperClass; incrementClass?: StepperClass }>()
const emit = defineEmits<{ decrement: []; increment: [] }>()
defineSlots<{ default(): unknown; decrement?(): unknown; increment?(): unknown }>()
const coarse = shallowRef(false)
let dispose: (() => void) | undefined
onMounted(() => {
  dispose = watch(() => props.variant, (variant, _, onCleanup) => {
    if (variant !== 'stacked') return
    const media = window.matchMedia('(pointer: coarse)')
    const update = () => { coarse.value = media.matches }
    update(); media.addEventListener('change', update)
    onCleanup(() => media.removeEventListener('change', update))
  }, { immediate: true })
})
onScopeDispose(() => dispose?.())
const vertical = computed(() => props.variant === 'stacked' && !coarse.value)
const directions = computed(() => vertical.value ? ['increment', 'decrement'] as const : ['decrement', 'increment'] as const)
</script>
<template>
  <InputStepperButton v-if="props.variant === 'split'" class="palm-ui-stepper-button--split palm-ui-stepper-button--start" :class="props.decrementClass" direction="decrement" :disabled="props.decreaseDisabled" :label="props.decrementLabel" :repeat="props.holdToRepeat" @step="emit('decrement')"><slot name="decrement"><IconMinus :size="16" aria-hidden="true" /></slot></InputStepperButton>
  <slot />
  <div v-if="props.variant === 'end' || props.variant === 'stacked'" class="palm-ui-input-steppers" :data-vertical="vertical || undefined">
    <InputStepperButton v-for="direction in directions" :key="direction" :direction="direction" :class="direction === 'decrement' ? props.decrementClass : props.incrementClass" :disabled="direction === 'decrement' ? props.decreaseDisabled : props.increaseDisabled" :label="direction === 'decrement' ? props.decrementLabel : props.incrementLabel" :repeat="props.holdToRepeat" @step="direction === 'increment' ? emit('increment') : emit('decrement')">
      <slot v-if="direction === 'decrement'" name="decrement"><IconChevronDown v-if="vertical" :size="14" aria-hidden="true" /><IconMinus v-else :size="16" aria-hidden="true" /></slot>
      <slot v-else name="increment"><IconChevronUp v-if="vertical" :size="14" aria-hidden="true" /><IconPlus v-else :size="16" aria-hidden="true" /></slot>
    </InputStepperButton>
  </div>
  <InputStepperButton v-if="props.variant === 'split'" class="palm-ui-stepper-button--split palm-ui-stepper-button--end" :class="props.incrementClass" direction="increment" :disabled="props.increaseDisabled" :label="props.incrementLabel" :repeat="props.holdToRepeat" @step="emit('increment')"><slot name="increment"><IconPlus :size="16" aria-hidden="true" /></slot></InputStepperButton>
</template>
