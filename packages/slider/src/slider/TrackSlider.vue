<script setup lang="ts">
import { computed, nextTick, onMounted, onUpdated, shallowRef, useAttrs, useId, useTemplateRef, useModel, watch, onScopeDispose } from 'vue'
import { useFormReset } from '@palmui/vue-core'
import { clampNumber } from '@palmui/forms/number'
import { createTrackLayout, thumbBounds, trackBounds, trackIndex, trackPositions, trackThumbHit, trackValue } from '@palmui/slider'
import type { SliderMark, SliderProps, SliderValue } from './types.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<SliderProps & {
  modelValue?: SliderValue | undefined
  modelModifiers?: Record<string, true | undefined> | undefined
}>(), {
  min: 0, max: 100, step: 1, orientation: 'horizontal', size: 'md', tone: 'accent',
  showValue: 'auto', showValueLabel: true,
})
const model = useModel(props, 'modelValue')
const emit = defineEmits<{ commit: [value: SliderValue]; 'update:modelValue': [value: SliderValue] }>()
const attrs = useAttrs()
const id = useId()
const labelId = `${id}-label`
const descriptionId = `${id}-description`
const axis = useTemplateRef<HTMLElement>('axis')
const rail = useTemplateRef<HTMLElement>('rail')
const active = shallowRef<number>()
const bounds = computed(() => trackBounds(props.min, props.max, props.step))
const midpoint = computed(() => bounds.value.min + (bounds.value.max - bounds.value.min) / 2)
const starting = model.value ?? props.defaultValue ?? midpoint.value
const initial = typeof starting === 'number' ? starting : [...starting]
const supplied = computed(() => model.value ?? initial)
const positions = computed(() => trackPositions(rawValues.value, bounds.value, gap.value))
const rawValues = computed(() => typeof supplied.value === 'number' ? [supplied.value] : supplied.value.length ? supplied.value : [midpoint.value])
const gap = computed(() => {
  if (rawValues.value.length < 2) return 0
  const requested = Number.isFinite(props.minStepsBetweenThumbs) ? Math.max(0, Math.floor(props.minStepsBetweenThumbs!)) : 0
  return Math.min(requested, Math.floor(bounds.value.regularSteps / (rawValues.value.length - 1)))
})
const values = computed(() => positions.value.map(index => trackValue(index, bounds.value)))
const multi = computed(() => values.value.length > 1)
const locked = computed(() => props.disabled || props.readonly)
let disposed = false
const interactionLocked = () => disposed || locked.value || !!axis.value?.querySelector('input[type="range"]:disabled')
const invalidState = computed(() => Boolean(props.invalid || props.error))
const name = computed(() => multi.value && props.name && !props.name.endsWith('[]') ? `${props.name}[]` : props.name)
const controlId = computed(() => typeof attrs.id === 'string' ? attrs.id : id)
const description = computed(() => [props.error || props.hint ? descriptionId : undefined, attrs['aria-describedby']].filter(Boolean).join(' ') || undefined)
const plainLabel = computed(() => props.label || (typeof attrs['aria-label'] === 'string' ? attrs['aria-label'] : 'Значение'))
const labelForThumb = (index: number) => props.thumbLabels?.[index] || (multi.value ? `${plainLabel.value} ${index + 1} / ${values.value.length}` : plainLabel.value)
const rangeAttr = (index: number, side: 'min' | 'max') => trackValue(thumbBounds(positions.value, index, bounds.value, gap.value)[side], bounds.value)

const position = (value: number) => {
  const { min, max } = bounds.value
  const progress = max > min ? (value - min) / (max - min) : 0
  return (props.inverted ? 1 - progress : progress) * 100
}
const fill = computed(() => {
  const points = [position(multi.value ? values.value[0]! : bounds.value.min), position(values.value.at(-1)!)]
  return { '--palm-slider-track-start': `${Math.min(...points)}%`, '--palm-slider-track-length': `${Math.abs(points[0]! - points[1]!)}%` }
})
const positionStyle = (value: number) => ({ '--palm-slider-track-position': `${position(value)}%` })
const decimals = (value: number) => {
  const [digits = '', exponent = '0'] = value.toString().split('e')
  return (digits.split('.')[1]?.length ?? 0) - Number(exponent)
}
const formatter = computed(() => {
  const { min, max, step } = bounds.value
  const digits = Math.min(20, Math.max(0, decimals(min), decimals(max), decimals(step)))
  try { return new Intl.NumberFormat(props.locale, props.formatOptions ?? { maximumFractionDigits: digits }) }
  catch { return new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }) }
})
const format = (value: number) => props.formatValue?.(value) ?? formatter.value.format(value)
// Keep rendering independent of user callback failures. The same snapshot
// drives accessible names, bubbles and the summary for this range.
type FormattingResult<T> = { value: T; failure?: { cause: unknown } }
const presentation = computed<FormattingResult<{ labels: string[]; summary: string }>>(() => {
  const current = values.value
  try {
    const labels = current.map(format)
    let summary = ''
    if (props.showValueLabel) {
      const range = formatter.value as Intl.NumberFormat & { formatRange?(start: number, end: number): string }
      // Never expose the computed range to a formatter that can retain it.
      summary = props.formatValueLabel
        ? props.formatValueLabel([...current])
        : !props.formatValue && current.length === 2 && range.formatRange
          ? range.formatRange(current[0]!, current[1]!) : labels.join(' – ')
    }
    return { value: { labels, summary } }
  } catch (cause) {
    const labels = current.map(String)
    return { value: { labels, summary: labels.join(' – ') }, failure: { cause } }
  }
})
const valueLabel = computed(() => presentation.value.value.summary)

const markPresentation = computed<FormattingResult<{ value: number; label: string | undefined }[]>>(() => {
  const grid = bounds.value
  const source: readonly (number | SliderMark)[] = props.marks === true
    ? grid.last <= (props.showMarkLabels ? 4 : 20)
      ? Array.from({ length: grid.last + 1 }, (_, index) => trackValue(index, grid))
      : [0, .25, .5, .75, 1].map(ratio => trackValue(trackIndex(grid.min + (grid.max - grid.min) * ratio, grid), grid))
    : Array.isArray(props.marks) ? props.marks : []
  const points = new Map<number, string | undefined>()
  for (const item of source) {
    const value = typeof item === 'number' ? item : item.value
    if (Number.isFinite(value) && value >= grid.min && value <= grid.max) {
      points.set(value, typeof item === 'number' ? undefined : item.label)
    }
  }
  const entries = [...points].sort(([a], [b]) => a - b)
  try {
    return { value: entries.map(([value, label]) => ({ value, label: label ?? (props.showMarkLabels ? format(value) : undefined) })) }
  } catch (cause) {
    return {
      value: entries.map(([value, label]) => ({ value, label: label ?? (props.showMarkLabels ? String(value) : undefined) })),
      failure: { cause },
    }
  }
})
const marks = computed(() => markPresentation.value.value)
const hasMarkLabels = computed(() => marks.value.some(mark => mark.label))
const selectedMark = (value: number) => value >= (multi.value ? values.value[0]! : bounds.value.min) && value <= values.value.at(-1)!

const inputFor = (index: number) => axis.value?.querySelector<HTMLInputElement>(`[data-slider-input="${index}"]`)
function thumbIndex(index: number, target: number) {
  const range = thumbBounds(positions.value, index, bounds.value, gap.value)
  return clampNumber(target, range.min, range.max)
}
function nearest(value: number) {
  const target = trackIndex(value, bounds.value)
  return positions.value.reduce((best, index, thumb) => {
    const distance = Math.abs(trackValue(index, bounds.value) - value)
    const bestDistance = Math.abs(values.value[best]! - value)
    return distance < bestDistance || (distance === bestDistance && Math.abs(thumbIndex(thumb, target) - target) < Math.abs(thumbIndex(best, target) - target))
      ? thumb : best
  }, 0)
}
// Validate both the authoritative model and its normalized, reachable range.
// The local lock includes an inherited disabled fieldset and disposal.
let inputRevision = 0
let pendingProposal: readonly number[] | undefined
function commitAccepted(value: SliderValue, inputTicket = inputRevision) {
  const committed = typeof value === 'number' ? value : [...value]
  const ticket = formattingFailureRevision
  void nextTick(() => {
    if (interactionLocked() || inputTicket !== inputRevision || ticket !== formattingFailureRevision || presentation.value.failure || markPresentation.value.failure) return
    const current = supplied.value
    const expected = typeof committed === 'number' ? [committed] : committed
    const accepted = typeof committed === 'number'
      ? Object.is(current, committed)
      : Array.isArray(current) && current.length === committed.length &&
        committed.every((item, index) => Object.is(item, current[index]))
    if (accepted && sameValues(values.value, expected)) emit('commit', committed)
  })
}

function update(index: number, target: number, commit = true): SliderValue | undefined {
  if (interactionLocked() || positions.value[index] === undefined) return
  const nextIndex = thumbIndex(index, target)
  if (!pendingProposal && nextIndex === positions.value[index]) return
  const nextValues = values.value.map((value, thumb) => thumb === index ? trackValue(nextIndex, bounds.value) : value)
  const next = typeof supplied.value === 'number' ? nextValues[0]! : nextValues
  if (pendingProposal && sameValues(pendingProposal, nextValues)) return
  // A changed discrete action supersedes a captured pointer gesture even
  // when the controlled parent subsequently declines the proposed value.
  if (commit && gesture) cancel()
  const inputTicket = ++inputRevision
  pendingProposal = [...nextValues]
  const drag = commit ? undefined : gesture
  if (drag) drag.expected = [...nextValues]
  try {
    // A return to the still-rendered scalar can be a new input proposal.
    if (Object.is(model.value, next)) emit('update:modelValue', next)
    else model.value = next
  }
  finally {
    void nextTick(() => { if (inputTicket === inputRevision) pendingProposal = undefined })
  }
  if (drag) void nextTick(() => {
    if (gesture === drag && (interactionLocked() || !sameValues(values.value, drag.expected))) cancel()
  })
  if (commit) commitAccepted(next, inputTicket)
  return next
}

function chooseMark(value: number) {
  if (interactionLocked()) return
  const index = nearest(value)
  inputFor(index)?.focus({ preventScroll: true })
  update(index, trackIndex(value, bounds.value))
}

function rtl(element: Element) { return element.ownerDocument.defaultView?.getComputedStyle(element).direction === 'rtl' }
function keyboard(event: KeyboardEvent, index: number) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return
  const current = positions.value[index]!
  const horizontalDirection = props.orientation === 'horizontal' && axis.value && rtl(axis.value) ? -1 : 1
  const stride = (event.shiftKey ? 10 : 1) * (props.inverted ? -1 : 1)
  const directions: Record<string, number> = { ArrowRight: horizontalDirection, ArrowLeft: -horizontalDirection, ArrowUp: 1, ArrowDown: -1 }
  const direction = directions[event.key]
  const next = direction ? current + stride * direction : ({
    Home: 0, End: bounds.value.last, PageUp: current + 10, PageDown: current - 10,
  } as Record<string, number>)[event.key]
  if (next === undefined || !Number.isFinite(next)) return
  event.preventDefault()
  update(index, next)
}
function nativeInput(event: Event, index: number) {
  const input = event.currentTarget as HTMLInputElement
  update(index, trackIndex(input.valueAsNumber, bounds.value))
  // A controlled parent may ignore a native input event.
  input.value = String(values.value[index])
}

interface Gesture {
  target: HTMLElement
  id: number
  index: number
  measure: (event: PointerEvent) => number
  offset: number
  startX: number
  startY: number
  moved: boolean
  expected: readonly number[]
  latest?: SliderValue | undefined
}
let gesture: Gesture | undefined
const sameValues = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

function start(event: PointerEvent) {
  if (interactionLocked() || gesture || !event.isPrimary || event.button !== 0 || event.defaultPrevented || !rail.value) return
  const target = event.currentTarget as HTMLElement
  const source = event.target as Element
  if (source.closest('button')) return
  const rect = rail.value.getBoundingClientRect()
  const vertical = props.orientation === 'vertical'
  const reverse = !vertical && rtl(target)
  const size = vertical ? rect.height : rect.width
  if (!size) return
  const measure = (position: PointerEvent) => {
    const offset = vertical ? rect.bottom - position.clientY : reverse ? rect.right - position.clientX : position.clientX - rect.left
    const ratio = offset / size
    return props.inverted ? 1 - ratio : ratio
  }
  const { min, max } = bounds.value
  const ratio = measure(event)
  const hit = trackThumbHit([...rail.value.querySelectorAll<HTMLElement>(':scope > [data-slider-thumb]')], event)
  const index = hit >= 0 ? hit : nearest(min + clampNumber(ratio, 0, 1) * (max - min))
  const offset = hit >= 0 && max > min ? (values.value[index]! - min) / (max - min) - ratio : 0
  event.preventDefault()
  inputFor(index)?.focus({ preventScroll: true })
  if (interactionLocked() || gesture) return
  // Match native bindings: a failed capture must not start a gesture.
  try { target.setPointerCapture(event.pointerId) } catch { return }
  active.value = index
  gesture = { target, id: event.pointerId, index, measure, offset, startX: event.clientX, startY: event.clientY, moved: false, expected: [...values.value] }
}

function seek(event: PointerEvent, drag: Gesture) {
  const { min, max } = bounds.value
  const ratio = clampNumber(drag.measure(event) + drag.offset, 0, 1)
  drag.latest = update(drag.index, trackIndex(min + ratio * (max - min), bounds.value), false) ?? drag.latest
}

function move(event: PointerEvent) {
  const drag = gesture
  if (!drag || event.pointerId !== drag.id) return
  if (interactionLocked()) { cancel(); return }
  if (!drag.moved) {
    const x = Math.abs(event.clientX - drag.startX), y = Math.abs(event.clientY - drag.startY)
    if (Math.max(x, y) < 3) return
    if (props.orientation === 'vertical' ? x > y : y > x) { cancel(); return }
    drag.moved = true
  }
  seek(event, drag)
}

function cancel() {
  const previous = gesture
  gesture = undefined
  active.value = undefined
  if (previous?.target.hasPointerCapture(previous.id)) previous.target.releasePointerCapture(previous.id)
}

function finish(event: PointerEvent) {
  const drag = gesture
  if (!drag || event.pointerId !== drag.id) return
  if (event.type === 'pointerup' && !interactionLocked()) {
    const x = Math.abs(event.clientX - drag.startX), y = Math.abs(event.clientY - drag.startY)
    if (!drag.moved && Math.max(x, y) >= 3 && (props.orientation === 'vertical' ? x > y : y > x)) { cancel(); return }
    seek(event, drag)
    if (gesture === drag && drag.latest !== undefined && !disposed) commitAccepted(drag.latest)
  }
  cancel()
}

// Report original failures through Vue's normal watcher error handling, not
// from the render function. Subsequent updates run after the DOM patch.
let formattingFailureRevision = 0
function reportFormattingFailure(failure: { cause: unknown } | undefined) {
  if (!failure) return
  formattingFailureRevision++
  cancel()
  throw failure.cause
}
watch(() => presentation.value.failure, reportFormattingFailure, { immediate: true, flush: 'post' })
watch(() => markPresentation.value.failure, reportFormattingFailure, { immediate: true, flush: 'post' })

// Compare the entire normalized range, not array identity or only one thumb.
watch(values, current => {
  if (gesture && !sameValues(current, gesture.expected)) cancel()
})
watch([bounds, locked, gap, () => props.orientation, () => props.inverted, () => positions.value.length], cancel)
let layout: ReturnType<typeof createTrackLayout> | undefined
onMounted(() => {
  if (!axis.value || !rail.value) return
  layout = createTrackLayout(axis.value, rail.value)
  layout.refresh()
})
onUpdated(() => layout?.refresh())
onScopeDispose(() => { disposed = true; cancel(); layout?.destroy() })
function syncInputs() {
  values.value.forEach((value, index) => {
    const input = inputFor(index)
    if (input) input.value = String(value)
  })
}
useFormReset(() => inputFor(0) ?? null, () => {
  cancel()
  model.value = typeof initial === 'number' ? initial : [...initial]
  void nextTick(syncInputs)
}, () => props.form, { state: () => [model.value, ...values.value], restore: syncInputs })
</script>

<template>
  <div v-bind="$attrs" :id="multi ? controlId : undefined" class="palm-ui-slider-track" :data-size="size" :data-tone="tone"
    :data-orientation="orientation" :data-value="showValue" :data-mark-labels="hasMarkLabels || undefined"
    :data-disabled="disabled || undefined" :data-readonly="readonly || undefined" :data-invalid="invalidState || undefined"
    :role="multi ? 'group' : undefined" :aria-labelledby="multi && label ? labelId : undefined"
    :aria-label="multi && !label ? plainLabel : undefined" :style="color ? { '--palm-slider-track-custom': color } : undefined">
    <div v-if="label || showValueLabel" class="palm-ui-slider-track__header">
      <label v-if="label && !multi" :id="labelId" :for="controlId">{{ label }}<span v-if="required" aria-hidden="true"> *</span></label>
      <span v-else-if="label" :id="labelId">{{ label }}<span v-if="required" aria-hidden="true"> *</span></span>
      <span v-if="showValueLabel" class="palm-ui-slider-track__summary">{{ valueLabel }}</span>
    </div>
    <div ref="axis" class="palm-ui-slider-track__axis" @pointerdown="start" @pointermove="move"
      @pointerup="finish" @pointercancel="finish" @lostpointercapture="finish">
      <div ref="rail" class="palm-ui-slider-track__rail" :style="fill">
        <span class="palm-ui-slider-track__fill" aria-hidden="true"></span>
        <template v-for="mark in marks" :key="mark.value">
          <span class="palm-ui-slider-track__mark" :data-in-range="selectedMark(mark.value) || undefined" :style="positionStyle(mark.value)" aria-hidden="true"></span>
          <button v-if="mark.label" type="button" class="palm-ui-slider-track__mark-label" :style="positionStyle(mark.value)"
            :disabled="disabled || readonly" :title="mark.label" @click="chooseMark(mark.value)">{{ mark.label }}</button>
        </template>
        <span v-for="(value, index) in values" :key="index" class="palm-ui-slider-track__thumb" :style="positionStyle(value)"
          :data-slider-thumb="index" :data-active="active === index || undefined">
          <input :id="multi ? `${controlId}-${index}` : controlId" class="palm-ui-slider-track__native" type="range"
            :data-slider-input="index" :name="name" :form="form"
            :min="rangeAttr(index, 'min')" :max="rangeAttr(index, 'max')" step="any" :value="value" :disabled="disabled"
            :aria-label="labelForThumb(index)" :aria-describedby="description" :aria-orientation="orientation"
            :aria-invalid="invalidState || undefined" :aria-readonly="readonly || undefined"
            :aria-valuemin="rangeAttr(index, 'min')" :aria-valuemax="rangeAttr(index, 'max')" :aria-valuetext="presentation.value.labels[index]"
            @keydown="keyboard($event, index)" @input="nativeInput($event, index)" />
          <span class="palm-ui-slider-track__knob" aria-hidden="true"></span>
          <span v-if="showValue !== 'never'" class="palm-ui-slider-track__bubble" aria-hidden="true">{{ presentation.value.labels[index] }}</span>
        </span>
      </div>
    </div>
    <p v-if="error || hint" :id="descriptionId" class="palm-ui-slider-track__hint" :role="error ? 'status' : undefined">{{ error || hint }}</p>
  </div>
</template>
