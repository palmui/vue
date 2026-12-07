<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import { clampNumber } from '@palmui/forms/number'
import { sliderBounds, snapSliderValue } from '@palmui/slider'
import { useFormReset } from '@palmui/vue-core'

const { label, min = 0, max = 100, step = 1, disabled = false, readonly = false, name, form } = defineProps<{
  label: string
  min?: number | undefined
  max?: number | undefined
  step?: number | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  name?: string | undefined
  form?: string | undefined
}>()
const model = defineModel<number>({ default: 0 })
const input = useTemplateRef<HTMLInputElement>('input')
const bounds = computed(() => sliderBounds(min, max, step))
const current = computed(() => snapSliderValue(model.value, bounds.value))
const stretch = shallowRef(0)
const pressed = shallowRef(false)
const progress = computed(() => {
  const { min, max } = bounds.value
  return max > min ? (current.value - min) / (max - min) * 100 : 0
})

interface PointerGesture {
  target: HTMLElement
  id: number
  startX: number
  startY: number
  startProgress: number
  left: number
  width: number
  direction: 1 | -1
  dragged: boolean
}
let gesture: PointerGesture | undefined
const dragThreshold = 3

function syncInput() {
  if (input.value) input.value.value = String(current.value)
}

function update(value: number) {
  const next = snapSliderValue(value, bounds.value)
  if (!readonly && next !== current.value) model.value = next
  // The model can veto a native keyboard change. Keep the input and the fill in sync.
  syncInput()
}

function updateFromRatio(ratio: number) {
  const { min, max } = bounds.value
  update(min + clampNumber(ratio, 0, 1) * (max - min))
}

function start(event: PointerEvent) {
  if (disabled || readonly || gesture || !event.isPrimary || event.button !== 0) return
  const target = event.currentTarget as HTMLElement
  const { left, width } = target.getBoundingClientRect()
  if (!width) return

  event.preventDefault()
  input.value?.focus({ preventScroll: true })
  gesture = {
    target,
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startProgress: progress.value / 100,
    left,
    width,
    direction: getComputedStyle(target).direction === 'rtl' ? -1 : 1,
    dragged: false,
  }
  target.setPointerCapture(event.pointerId)
  pressed.value = true
}

function move(event: PointerEvent) {
  const drag = gesture
  if (!drag || event.pointerId !== drag.id) return
  const delta = event.clientX - drag.startX
  if (!drag.dragged) {
    const horizontal = Math.abs(delta)
    const vertical = Math.abs(event.clientY - drag.startY)
    if (Math.max(horizontal, vertical) < dragThreshold) return
    if (vertical > horizontal) {
      clearGesture()
      return
    }
    drag.dragged = true
  }
  const ratio = drag.startProgress + delta / drag.width * drag.direction
  const excess = (ratio - clampNumber(ratio, 0, 1)) * drag.width * drag.direction
  stretch.value = 6 * excess / (Math.abs(excess) + 24)
  updateFromRatio(ratio)
}

function clearGesture() {
  const previous = gesture
  gesture = undefined
  stretch.value = 0
  pressed.value = false
  if (previous?.target.hasPointerCapture(previous.id)) previous.target.releasePointerCapture(previous.id)
}

function finish(event: PointerEvent) {
  const drag = gesture
  if (!drag || event.pointerId !== drag.id) return
  if (event.type === 'pointerup' && !drag.dragged && Math.abs(event.clientY - drag.startY) < dragThreshold) {
    const ratio = (event.clientX - drag.left) / drag.width
    updateFromRatio(drag.direction === 1 ? ratio : 1 - ratio)
  }
  clearGesture()
}

watch([bounds, () => disabled || readonly], clearGesture)
onScopeDispose(clearGesture)
const initial = model.value
useFormReset(input, () => {
  clearGesture()
  model.value = initial
  syncInput()
}, () => form)
</script>

<template>
  <div
    class="palm-ui-slider"
    :data-disabled="disabled || undefined"
    :data-readonly="readonly || undefined"
    :data-pressed="pressed || undefined"
    :style="{ '--palm-slider-progress': `${progress}%`, '--palm-slider-stretch': `${stretch}px` }"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
  >
    <input
      ref="input"
      class="palm-ui-slider__input"
      type="range"
      :aria-label="label"
      :aria-readonly="readonly || undefined"
      :min="bounds.min"
      :max="bounds.max"
      :step="bounds.step"
      :value="current"
      :disabled="disabled"
      :name="name"
      :form="form"
      @input="update(($event.currentTarget as HTMLInputElement).valueAsNumber)"
    />
    <div class="palm-ui-slider__surface" aria-hidden="true">
      <span class="palm-ui-slider__fill"></span>
      <span class="palm-ui-slider__marks"><i v-for="mark in 9" :key="mark"></i></span>
      <span class="palm-ui-slider__handle"></span>
      <span class="palm-ui-slider__label">{{ label }}</span>
      <span class="palm-ui-slider__value">{{ current }}</span>
    </div>
  </div>
</template>
