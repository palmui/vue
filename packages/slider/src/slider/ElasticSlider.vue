<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, useTemplateRef, useModel, watch } from 'vue'
import { clampNumber } from '@palmui/forms/number'
import { sliderBounds, snapSliderValue } from '@palmui/slider'
import { useFormReset } from '@palmui/vue-core'

const props = withDefaults(defineProps<{
  label: string
  min?: number | undefined
  max?: number | undefined
  step?: number | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  name?: string | undefined
  form?: string | undefined
  modelValue?: number | undefined
  modelModifiers?: Record<string, true | undefined> | undefined
}>(), { min: 0, max: 100, step: 1, disabled: false, readonly: false, modelValue: 0 })
const model = useModel(props, 'modelValue')
const emit = defineEmits<{ commit: [value: number]; 'update:modelValue': [value: number] }>()
const input = useTemplateRef<HTMLInputElement>('input')
const bounds = computed(() => sliderBounds(props.min, props.max, props.step))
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
  expected: number
  latest?: number | undefined
}
let gesture: PointerGesture | undefined
const dragThreshold = 3
let disposed = false
const locked = () => disposed || props.disabled || props.readonly || !!input.value?.matches(':disabled')

function syncInput() {
  if (input.value) input.value.value = String(current.value)
}

// The parent may change the model, bounds or form lock during update:modelValue.
// Publish only a still-accepted, reachable value after Vue has patched the input.
// A proposal may synchronously enter another input handler before the
// controlled model reaches this component. Only its newest owner can commit.
let inputRevision = 0
let pendingProposal: number | undefined
function commitAccepted(value: number, ticket = inputRevision) {
  void nextTick(() => {
    if (ticket === inputRevision && !locked() && Object.is(model.value, value) && Object.is(current.value, value)) {
      emit('commit', value)
    }
  })
}

function update(value: number, commit = true): number | undefined {
  const next = snapSliderValue(value, bounds.value)
  const changed = !locked() && next !== (pendingProposal ?? current.value)
  if (changed) {
    if (commit && gesture) clearGesture()
    const ticket = ++inputRevision
    pendingProposal = next
    const drag = commit ? undefined : gesture
    if (drag) drag.expected = next
    try {
      // The rendered prop may still equal the newest proposal. Do not let
      // useModel discard a return to that value during a reentrant update.
      if (Object.is(model.value, next)) emit('update:modelValue', next)
      else model.value = next
    }
    finally {
      void nextTick(() => { if (ticket === inputRevision) pendingProposal = undefined })
    }
    // A rejection may leave the model unchanged and never trigger a watcher.
    if (drag) void nextTick(() => {
      if (gesture === drag && (locked() || current.value !== drag.expected)) clearGesture()
    })
    if (commit && !disposed) commitAccepted(next, ticket)
  }
  // The model can veto a native keyboard change. Keep the input and the fill in sync.
  syncInput()
  return changed ? next : undefined
}

function updateFromRatio(ratio: number) {
  const { min, max } = bounds.value
  return update(min + clampNumber(ratio, 0, 1) * (max - min), false)
}
function keyboard(event: KeyboardEvent) {
  if (locked() && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key)) event.preventDefault()
}

function start(event: PointerEvent) {
  if (locked() || gesture || !event.isPrimary || event.button !== 0 || event.defaultPrevented) return
  const target = event.currentTarget as HTMLElement
  const { left, width } = target.getBoundingClientRect()
  if (!width) return

  event.preventDefault()
  input.value?.focus({ preventScroll: true })
  if (locked() || gesture) return
  // An inactive pointer or a detached capture target cannot own a gesture.
  try { target.setPointerCapture(event.pointerId) } catch { return }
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
    expected: current.value,
  }
  pressed.value = true
}

function move(event: PointerEvent) {
  const drag = gesture
  if (!drag || event.pointerId !== drag.id) return
  if (locked()) { clearGesture(); return }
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
  drag.latest = updateFromRatio(ratio) ?? drag.latest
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
  if (event.type === 'pointerup' && !locked()) {
    const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY
    if (drag.dragged || (Math.abs(dx) >= dragThreshold && Math.abs(dx) >= Math.abs(dy))) {
      drag.latest = updateFromRatio(drag.startProgress + dx / drag.width * drag.direction) ?? drag.latest
    } else if (Math.max(Math.abs(dx), Math.abs(dy)) < dragThreshold) {
      const ratio = (event.clientX - drag.left) / drag.width
      drag.latest = updateFromRatio(drag.direction === 1 ? ratio : 1 - ratio) ?? drag.latest
    }
    if (gesture === drag && drag.latest !== undefined && !disposed) commitAccepted(drag.latest)
  }
  clearGesture()
}

// Accepted input keeps the current gesture. External replacement retires it.
watch(current, value => {
  if (gesture && value !== gesture.expected) clearGesture()
})
watch([bounds, () => props.disabled || props.readonly], clearGesture)
onScopeDispose(() => { disposed = true; clearGesture() })
const initial = model.value
useFormReset(input, () => {
  clearGesture()
  model.value = initial
  syncInput()
  void nextTick(syncInput)
}, () => props.form, { state: () => [model.value, bounds.value], restore: syncInput })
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
      @keydown="keyboard" @input="update(($event.currentTarget as HTMLInputElement).valueAsNumber)"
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
