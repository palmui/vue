<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, useTemplateRef, watch, type Component } from 'vue'
import { IconX } from '@tabler/icons-vue'
import { Dialog } from '@palmui/vue-modal'
import { useAnchoredPopover } from '@palmui/vue-popover'
import type { FieldSize } from '@palmui/vue-forms'
import type { Tone } from '@palmui/vue-primitives'

const props = defineProps<{
  id: string
  title: string
  icon?: Component | undefined
  closeLabel: string
  opener: HTMLElement | null
  responsive: boolean
  wide: boolean
  size: FieldSize
  tone: Tone
  revision: string
}>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ restoreFocus: [] }>()
defineSlots<{ default(): unknown; footer?(): unknown; operator?(): unknown }>()
const narrow = shallowRef(false)
const modal = computed(() => narrow.value && props.responsive)
const popup = useTemplateRef<HTMLElement>('popup')
const content = useTemplateRef<HTMLElement>('content')
let shouldFocus = true
let stopMedia: (() => void) | undefined
onMounted(() => {
  const media = window.matchMedia('(max-width: 600px)')
  const update = () => { narrow.value = media.matches }
  update()
  media.addEventListener('change', update)
  stopMedia = () => media.removeEventListener('change', update)
})
onScopeDispose(() => stopMedia?.())

function focusStep() {
  const target = content.value?.querySelector<HTMLElement>('[data-filter-step]') ??
    content.value?.querySelector<HTMLElement>('[data-filter-heading]') ??
    content.value?.closest('.palm-ui-dialog__panel')?.querySelector<HTMLElement>('.palm-ui-dialog__title')
  target?.focus({ preventScroll: true })
  if (target) shouldFocus = false
}
function dismiss() { open.value = false }
// Keep placement tied to the chip's layout box while its buttons bounce.
const anchor = computed(() => props.opener?.closest<HTMLElement>('.palm-ui-data-filters__chip-anchor') ?? props.opener)
const { style } = useAnchoredPopover(popup, content, anchor, () => open.value && !modal.value,
  () => props.opener?.closest('[dir="rtl"]') ? 'end' : 'start', dismiss,
  () => { if (shouldFocus) focusStep() }, () => props.revision,
  { tokenPrefix: 'nav-menu', fitAvailableHeight: true })

watch(() => props.revision, async () => {
  shouldFocus = true
  await nextTick()
  if (modal.value || (popup.value && popup.value.style.visibility === 'visible')) {
    const scrollable = modal.value ? content.value?.closest('.palm-ui-dialog__body') : content.value
    if (scrollable) scrollable.scrollTop = 0
    focusStep()
  }
})
watch([open, popup], ([visible, panel], _, onCleanup) => {
  if (!visible || !panel) return
  shouldFocus = true
  const doc = panel.ownerDocument
  function outside(event: Event) {
    const path = event.composedPath()
    if (path.includes(panel!) || (props.opener && path.includes(props.opener))) return
    dismiss()
  }
  doc.addEventListener('pointerdown', outside)
  doc.addEventListener('focusin', outside)
  onCleanup(() => {
    doc.removeEventListener('pointerdown', outside)
    doc.removeEventListener('focusin', outside)
  })
}, { flush: 'post' })
function keydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
  event.preventDefault()
  close()
}
function preventImplicitSubmit(event: KeyboardEvent) {
  const input = event.target
  if (!event.defaultPrevented && !event.isComposing && input instanceof HTMLInputElement &&
    input.form && input.form.contains(content.value) && input.matches('input:not([type]), [type="text"], [type="search"], [type="number"]')) {
    event.preventDefault()
  }
}
function close() {
  dismiss()
  if (!modal.value) void nextTick(() => emit('restoreFocus'))
}
defineExpose({ close, focusStep })
</script>

<template>
  <Dialog v-if="modal" :id="id" v-model="open" :title="title" :close-label="closeLabel" :return-focus="false"
    class="palm-ui-data-filters__sheet" :class="`palm-ui-tone--${tone}`" :data-size="size" :data-has-operator="!!$slots.operator || undefined"
    @after-open="focusStep" @after-close="emit('restoreFocus')">
    <template #header="{ close, titleId }">
      <h2 :id="titleId" class="palm-ui-dialog__title palm-ui-data-filters__heading" tabindex="-1">
        <component :is="icon" v-if="icon" :size="16" aria-hidden="true" /><span>{{ title }}</span>
      </h2>
      <slot name="operator" />
      <button type="button" :aria-label="closeLabel" class="palm-ui-dialog__close" data-modal-close @click="close">
        <IconX :size="18" aria-hidden="true" />
      </button>
    </template>
    <div ref="content" class="palm-ui-data-filters__editor-body" @keydown.enter="preventImplicitSubmit"><slot /></div>
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </Dialog>
  <section v-else-if="open" :id="id" ref="popup" popover="manual" :aria-labelledby="`${id}-title`"
    class="palm-ui-data-filters__popup" :class="`palm-ui-tone--${tone}`" :data-wide="wide || undefined" :data-size="size"
    :style="style" @keydown="keydown">
    <div ref="content" class="palm-ui-data-filters__surface">
      <header class="palm-ui-data-filters__surface-header">
        <h2 :id="`${id}-title`" class="palm-ui-data-filters__heading" tabindex="-1" data-filter-heading>
          <component :is="icon" v-if="icon" :size="16" aria-hidden="true" /><span>{{ title }}</span>
        </h2>
        <slot name="operator" />
        <button v-if="!$slots.operator" type="button" :aria-label="closeLabel" class="palm-ui-dialog__close" @click="close">
          <IconX :size="18" aria-hidden="true" />
        </button>
      </header>
      <div class="palm-ui-data-filters__editor-body" @keydown.enter="preventImplicitSubmit"><slot /></div>
      <footer v-if="$slots.footer" class="palm-ui-data-filters__surface-footer"><slot name="footer" /></footer>
    </div>
  </section>
</template>
