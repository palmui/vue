<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { tourIndex, observeTourPlacement, tourLabels, type TourLabels, type TourPlacement } from '@palmui/feedback'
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
  labels?: Partial<TourLabels>
}>()
const emit = defineEmits<{ finish: []; skip: [] }>()
defineSlots<{ default?(props: { step: TourStep; index: number }): unknown }>()
const copy = computed(() => ({ ...tourLabels, ...labels }))
const index = computed(() => tourIndex(step.value, steps.length))
const current = computed(() => steps[index.value])
const visible = computed({ get: () => open.value && !!current.value, set: value => { open.value = value } })
const descriptionId = `palm-ui-tour-${useId()}-description`
const panel = useTemplateRef<HTMLElement>('card')
const placement = shallowRef<TourPlacement>()
const position = computed(() => placement.value)
const spotlight = computed(() => {
  const rect = placement.value?.spotlight
  return rect ? { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' } : undefined
})
let dismissal = 0
let disposed = false
onScopeDispose(() => { disposed = true; dismissal++ })

watch([visible, current, panel, () => spotlightPadding], async ([show, item, card, padding], _, onCleanup) => {
  placement.value = undefined
  if (!show || !item || !card) return
  let cancelled = false
  let binding: ReturnType<typeof observeTourPlacement> | undefined
  onCleanup(() => { cancelled = true; binding?.destroy() })
  await nextTick()
  if (cancelled || !card.isConnected) return
  binding = observeTourPlacement({
    card, surface: card.closest('dialog') ?? card, target: item.target, padding,
    onPlacement: result => { if (!cancelled) placement.value = result },
  })
  if (cancelled) binding.destroy()
}, { flush: 'post', immediate: true })

watch(index, async (value, previous) => {
  const card = panel.value
  const tree = card?.getRootNode() as Document | ShadowRoot | undefined
  const focused = tree?.activeElement
  if (value !== 0 || previous <= 0 || !card || !focused || !card.contains(focused) || !focused.matches('.palm-ui-tour__back')) return
  await nextTick()
  if (!disposed && visible.value && index.value === 0 && card.isConnected && (!focused.isConnected || !focused.getClientRects().length) &&
      (tree?.activeElement === card.ownerDocument.body || tree?.activeElement === focused || tree?.activeElement === null)) {
    card.querySelector<HTMLElement>('.palm-ui-tour__next')?.focus({ preventScroll: true })
  }
})
async function dismiss(reason: 'finish' | 'skip') {
  if (!visible.value) return
  const request = ++dismissal
  visible.value = false
  await nextTick()
  if (disposed || request !== dismissal || open.value) return
  if (reason === 'finish') emit('finish')
  else emit('skip')
}
function back(): void { if (index.value > 0) step.value = index.value - 1 }
function next(): void {
  if (index.value < steps.length - 1) step.value = index.value + 1
  else void dismiss('finish')
}
function skip(): void { void dismiss('skip') }
function handleKeys(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
  const target = event.target
  if (target instanceof Element && (target.closest('input, textarea, select') || target.closest<HTMLElement>('[contenteditable]')?.isContentEditable)) return
  if (event.key === 'ArrowLeft') { event.preventDefault(); back() }
  if (event.key === 'ArrowRight') { event.preventDefault(); next() }
}
</script>

<template>
  <Dialog v-if="current" v-model="visible" :title="current.title" :aria-describedby="current.description ? descriptionId : undefined" class="palm-ui-tour" :close-on-backdrop="false" :lock-scroll="false"
    initial-focus=".palm-ui-tour__next" @close="$event.reason === 'escape' && emit('skip')">
    <template #header><span hidden /></template>
    <div v-if="spotlight" class="palm-ui-tour__spotlight" :style="spotlight" aria-hidden="true" />
    <div v-else class="palm-ui-tour__shade" aria-hidden="true" />
    <section ref="card" class="palm-ui-tour__card" :data-anchored="!!position || undefined" @keydown="handleKeys"
      :style="{ '--palm-ui-tour-left': position ? `${position.x}px` : undefined, '--palm-ui-tour-top': position ? `${position.y}px` : undefined }">
      <header class="palm-ui-feedback-heading">
        <h2 aria-live="polite">{{ current.title }}</h2>
        <button type="button" class="palm-ui-dialog__close" :aria-label="copy.close" @click="skip"><IconX :size="18" aria-hidden="true" /></button>
      </header>
      <p v-if="current.description" :id="descriptionId">{{ current.description }}</p>
      <slot :step="current" :index="index" />
      <Progress v-if="progress === 'bar'" :value="index + 1" :max="steps.length" :label="copy.progress" size="sm" />
      <span v-else-if="progress === 'dots'" class="palm-ui-tour__dots" :aria-label="`${index + 1} / ${steps.length}`">
        <span v-for="(_, i) in steps" :key="i" :data-current="i === index || undefined" aria-hidden="true" />
      </span>
      <div class="palm-ui-feedback-actions">
        <Button variant="ghost" size="sm" @click="skip">{{ copy.skip }}</Button>
        <span v-if="progress === 'fraction'" class="palm-ui-tour__fraction">{{ index + 1 }} / {{ steps.length }}</span>
        <Button v-if="index > 0" class="palm-ui-tour__back" variant="ghost" size="sm" @click="back">{{ copy.back }}</Button>
        <Button class="palm-ui-tour__next" size="sm" @click="next">{{ index + 1 < steps.length ? copy.next : copy.finish }}</Button>
      </div>
    </section>
  </Dialog>
</template>
