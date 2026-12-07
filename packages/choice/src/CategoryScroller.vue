<script setup lang="ts">
import { onMounted, onScopeDispose, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-vue'
import ChoiceChips from './ChoiceChips.vue'
import { IconButton } from '@palmui/vue-primitives'
import { scrollEdges } from '@palmui/choice'
import type { CategoryScrollerProps } from './category-scroller.types.js'
import type { ChoiceChipValue, ChoiceChipsValue } from './choice-chips.types.js'

const { options, label, disabled = false, scrollLabels } = defineProps<CategoryScrollerProps>()
const model = defineModel<ChoiceChipValue | null>({ default: null })
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const track = useTemplateRef<HTMLDivElement>('track')
const previous = useTemplateRef<InstanceType<typeof IconButton>>('previous')
const next = useTemplateRef<InstanceType<typeof IconButton>>('next')
const viewportId = useId()
const edges = shallowRef({ left: false, right: false })

function select(value: ChoiceChipsValue) {
  if (typeof value === 'string' || typeof value === 'number') model.value = value
}

function updateEdges() {
  const el = viewport.value
  const view = el?.ownerDocument.defaultView
  if (!el || !view) return
  const rtl = view.getComputedStyle(el).direction === 'rtl'
  const { left, right } = scrollEdges(el.scrollLeft, el.scrollWidth, el.clientWidth, rtl)
  if (left === edges.value.left && right === edges.value.right) return
  edges.value = { left, right }

  const active = el.ownerDocument.activeElement
  const lostLeft = !left && active === previous.value?.button
  const lostRight = !right && active === next.value?.button
  if (!lostLeft && !lostRight) return
  const bounds = el.getBoundingClientRect()
  const visible = Array.from(el.querySelectorAll<HTMLButtonElement>('[role="radio"]:enabled')).filter(button => {
    const rect = button.getBoundingClientRect()
    return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
  })
  const nearEnd = lostRight !== rtl
  const target = (nearEnd ? visible.at(-1) : visible[0]) ?? el
  target.focus({ preventScroll: true })
}

function scroll(direction: -1 | 1) {
  const el = viewport.value
  if (!el) return
  const arrowWidth = (previous.value?.button ?? next.value?.button)?.offsetWidth ?? 0
  const step = Math.max(el.clientWidth - arrowWidth * 2, el.clientWidth / 2)
  el.scrollBy({ left: direction * step })
}

function reveal(button: HTMLButtonElement) {
  const el = viewport.value
  if (!el) return
  const bounds = el.getBoundingClientRect()
  const rect = button.getBoundingClientRect()
  const start = bounds.left + (previous.value?.button?.offsetWidth ?? 0)
  const end = bounds.right - (next.value?.button?.offsetWidth ?? 0)
  const delta = rect.left < start ? rect.left - start : Math.max(0, rect.right - end)
  if (delta) el.scrollBy({ left: delta, behavior: 'instant' })
}

function onFocus(event: FocusEvent) {
  const button = event.target as HTMLButtonElement
  if (button.getAttribute('role') === 'radio') reveal(button)
}

function revealSelection() {
  const button = viewport.value?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')
  if (button) reveal(button)
}

let observer: ResizeObserver | undefined
onMounted(() => {
  updateEdges()
  revealSelection()
  observer = new ResizeObserver(updateEdges)
  if (viewport.value) observer.observe(viewport.value)
  if (track.value) observer.observe(track.value)
})
onScopeDispose(() => observer?.disconnect())
watch(model, revealSelection, { flush: 'post' })
</script>

<template>
  <div class="palm-ui-category-scroller">
    <div v-if="edges.left" class="palm-ui-category-scroller__edge palm-ui-category-scroller__edge--left">
      <IconButton ref="previous" size="sm" variant="secondary" class="palm-ui-category-scroller__arrow"
        :label="scrollLabels?.left ?? 'Scroll left'" :aria-controls="viewportId" @click="scroll(-1)">
        <IconChevronLeft :size="18" />
      </IconButton>
    </div>
    <div :id="viewportId" ref="viewport" class="palm-ui-category-scroller__viewport" tabindex="-1"
      @scroll.passive="updateEdges" @focusin="onFocus">
      <div ref="track" class="palm-ui-category-scroller__track">
        <ChoiceChips :model-value="model" :options="options" :label="label" :disabled="disabled"
          mode="single" :animate="false" @update:model-value="select" />
      </div>
    </div>
    <div v-if="edges.right" class="palm-ui-category-scroller__edge palm-ui-category-scroller__edge--right">
      <IconButton ref="next" size="sm" variant="secondary" class="palm-ui-category-scroller__arrow"
        :label="scrollLabels?.right ?? 'Scroll right'" :aria-controls="viewportId" @click="scroll(1)">
        <IconChevronRight :size="18" />
      </IconButton>
    </div>
  </div>
</template>
