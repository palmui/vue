<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { tourIndex, tourPadding, tourPosition } from '@palmui/feedback'
import { listenToViewport, viewportBounds } from '@palmui/core'
import { IconX } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { Dialog } from '@palmui/vue-modal'
import { Progress } from '@palmui/vue-primitives'
import type { TourProgress, TourStep } from './feedback.types.js'

const open = defineModel<boolean>({ default: false })
const step = defineModel<number>('step', { default: 0 })
const { steps, progress = 'fraction', labels, spotlightPadding = 8 } = defineProps<{
  steps: readonly TourStep[]
  progress?: TourProgress
  spotlightPadding?: number
  labels?: Partial<{ back: string; next: string; finish: string; skip: string; close: string; progress: string }>
}>()
const emit = defineEmits<{ finish: []; skip: [] }>()
defineSlots<{ default?(props: { step: TourStep; index: number }): unknown }>()
const index = computed(() => tourIndex(step.value, steps.length))
const current = computed(() => steps[index.value])
const visible = computed({ get: () => open.value && !!current.value, set: value => { open.value = value } })
const panel = useTemplateRef<HTMLElement>('card')
const bounds = shallowRef<DOMRectReadOnly>()
const position = shallowRef<{ x: number; y: number }>()
const padding = computed(() => tourPadding(spotlightPadding))
const spotlight = computed(() => {
  const rect = bounds.value
  if (!rect) return
  return { left: `${rect.left - padding.value}px`, top: `${rect.top - padding.value}px`,
    width: `${rect.width + padding.value * 2}px`, height: `${rect.height + padding.value * 2}px` }
})

watch([visible, current, panel, padding], async ([show, item, card], _, onCleanup) => {
  bounds.value = undefined
  position.value = undefined
  if (!show || !item || !card) return
  const document = card.ownerDocument
  const view = document.defaultView
  if (!view) return
  const anchor = item.target
  let target: HTMLElement | null = null
  if (typeof anchor === 'string') {
    try { target = document.querySelector<HTMLElement>(anchor) } catch { target = null }
  } else target = typeof anchor === 'function' ? anchor() : anchor ?? null
  if (!target?.getClientRects().length) return

  if (target.ownerDocument !== document) return
  let cancelled = false
  function update(): void {
    if (cancelled || !target?.isConnected || !target.getClientRects().length) {
      bounds.value = undefined
      position.value = undefined
      return
    }
    const rect = target.getBoundingClientRect()
    const result = tourPosition(rect, { width: card!.offsetWidth, height: card!.offsetHeight }, viewportBounds(view!), padding.value)
    bounds.value = result ? rect : undefined
    position.value = result
  }
  const observer = view.ResizeObserver ? new view.ResizeObserver(update) : undefined
  observer?.observe(target)
  observer?.observe(card)
  const release = listenToViewport(view, update, update, update)
  onCleanup(() => { cancelled = true; observer?.disconnect(); release() })
  await nextTick()
  if (cancelled || !target.isConnected) return
  const rect = target.getBoundingClientRect()
  const viewport = viewportBounds(view)
  if (rect.top < viewport.top || rect.bottom > viewport.top + viewport.height) target.scrollIntoView({ block: 'center', behavior: 'instant' })
  update()
}, { flush: 'post' })

function back(): void { if (index.value > 0) step.value = index.value - 1 }
function next(): void {
  if (index.value < steps.length - 1) step.value = index.value + 1
  else { visible.value = false; emit('finish') }
}
function skip(): void { visible.value = false; emit('skip') }
function handleKeys(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey
    || event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return
  if (event.key === 'ArrowLeft') { event.preventDefault(); back() }
  if (event.key === 'ArrowRight') { event.preventDefault(); next() }
}
</script>

<template>
  <Dialog v-if="current" v-model="visible" :title="current.title" class="palm-ui-tour" :close-on-backdrop="false" :lock-scroll="false"
    initial-focus=".palm-ui-tour__next" @close="$event.reason === 'escape' && emit('skip')">
    <template #header><span hidden /></template>
    <div v-if="spotlight" class="palm-ui-tour__spotlight" :style="spotlight" aria-hidden="true" />
    <div v-else class="palm-ui-tour__shade" aria-hidden="true" />
    <section ref="card" class="palm-ui-tour__card" :data-anchored="!!position || undefined" @keydown="handleKeys"
      :style="{ '--palm-ui-tour-left': position ? `${position.x}px` : undefined, '--palm-ui-tour-top': position ? `${position.y}px` : undefined }">
      <header class="palm-ui-feedback-heading">
        <h2 aria-live="polite">{{ current.title }}</h2>
        <button type="button" class="palm-ui-dialog__close" :aria-label="labels?.close ?? 'Закрыть'" @click="skip"><IconX :size="18" aria-hidden="true" /></button>
      </header>
      <p v-if="current.description">{{ current.description }}</p>
      <slot :step="current" :index="index" />
      <Progress v-if="progress === 'bar'" :value="index + 1" :max="steps.length" :label="labels?.progress ?? 'Прогресс тура'" size="sm" />
      <span v-else-if="progress === 'dots'" class="palm-ui-tour__dots" :aria-label="`${index + 1} / ${steps.length}`">
        <span v-for="(_, i) in steps" :key="i" :data-current="i === index || undefined" aria-hidden="true" />
      </span>
      <div class="palm-ui-feedback-actions">
        <Button variant="ghost" size="sm" @click="skip">{{ labels?.skip ?? 'Пропустить' }}</Button>
        <span v-if="progress === 'fraction'" class="palm-ui-tour__fraction">{{ index + 1 }} / {{ steps.length }}</span>
        <Button v-if="index > 0" variant="ghost" size="sm" @click="back">{{ labels?.back ?? 'Назад' }}</Button>
        <Button class="palm-ui-tour__next" size="sm" @click="next">{{ index + 1 < steps.length ? labels?.next ?? 'Далее' : labels?.finish ?? 'Готово' }}</Button>
      </div>
    </section>
  </Dialog>
</template>
