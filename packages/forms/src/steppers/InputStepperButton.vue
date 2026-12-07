<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { usePressRepeat } from './usePressRepeat.js'
const props = defineProps<{ disabled: boolean; label: string; repeat: boolean; direction: 'increment' | 'decrement' }>()
const emit = defineEmits<{ step: [] }>()
const button = useTemplateRef<HTMLButtonElement>('button')
const press = usePressRepeat(button, () => props.disabled, () => props.repeat, () => emit('step'))
</script>
<template><button ref="button" type="button" class="palm-ui-stepper-button" :data-direction="props.direction" :aria-label="props.label" :disabled="props.disabled" @pointerdown="press.pointerdown" @pointerleave="press.stop" @lostpointercapture="press.stop" @click="press.click"><slot /></button></template>
