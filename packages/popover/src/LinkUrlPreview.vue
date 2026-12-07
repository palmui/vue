<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconArrowUpRight, IconCheck, IconCopy, IconLink, IconWorld } from '@tabler/icons-vue'
import { linkPreviewLabels, type LinkPreviewLabels } from './link.types.js'
import { useAnchoredPopover } from './useAnchoredPopover.js'
import { resolveLinkPreviewAddress } from '@palmui/popover'

const { anchor, href, labels } = defineProps<{
  anchor: HTMLAnchorElement | null
  href: string
  labels?: Partial<LinkPreviewLabels> | undefined
}>()
defineSlots<{ default(): unknown }>()
const messages = computed(() => ({ ...linkPreviewLabels, ...labels }))
const id = useId()
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const panel = useTemplateRef<HTMLElement>('panel')
const content = useTemplateRef<HTMLElement>('content')
const address = shallowRef('')
const copyStatus = shallowRef<'copied' | 'copyError'>()
const open = computed(() => Boolean(address.value))
const supported = computed(() => Boolean(resolveAddress()))
let pinned = false
let copyRevision = 0
let timer: ReturnType<typeof setTimeout> | undefined

function resolveAddress() {
  return anchor ? resolveLinkPreviewAddress(href, anchor.ownerDocument.baseURI) : ''
}

function cancelTimer() {
  clearTimeout(timer)
  timer = undefined
}

function close() {
  cancelTimer()
  pinned = false
  copyRevision++
  address.value = ''
  copyStatus.value = undefined
}

function toggle() {
  cancelTimer()
  if (pinned) {
    close()
    return
  }
  address.value = resolveAddress()
  pinned = open.value
}

function onEnter(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  cancelTimer()
  if (!open.value) timer = setTimeout(() => { address.value = resolveAddress() }, 180)
}

function onAnchorFocus() {
  if (open.value || !anchor?.matches(':focus-visible')) return
  cancelTimer()
  address.value = resolveAddress()
}

function onLeave(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  cancelTimer()
  if (!pinned && open.value) {
    timer = setTimeout(() => {
      const popup = panel.value
      if (!anchor?.matches(':focus-visible') && !popup?.contains(popup.ownerDocument.activeElement)) close()
    }, 240)
  }
}

async function copy() {
  const popup = panel.value
  const url = address.value
  const revision = ++copyRevision
  if (!popup || !url) return
  let status: typeof copyStatus.value = 'copied'
  try {
    const clipboard = popup.ownerDocument.defaultView?.navigator.clipboard
    if (!clipboard) throw new Error('Clipboard unavailable')
    await clipboard.writeText(url)
  } catch {
    status = 'copyError'
  }
  if (copyRevision === revision && panel.value === popup && address.value === url) copyStatus.value = status
}

const { style } = useAnchoredPopover(panel, content, () => anchor, open, 'center', close, () => {}, undefined, {
  tokenPrefix: 'dropdown-menu', placement: 'top',
})

watch(() => href, close)
watch(() => anchor, (element, _, onCleanup) => {
  if (!element) return
  element.addEventListener('pointerenter', onEnter)
  element.addEventListener('pointerleave', onLeave)
  element.addEventListener('focus', onAnchorFocus)
  element.addEventListener('click', close)
  onCleanup(() => {
    element.removeEventListener('pointerenter', onEnter)
    element.removeEventListener('pointerleave', onLeave)
    element.removeEventListener('focus', onAnchorFocus)
    element.removeEventListener('click', close)
    close()
  })
}, { immediate: true })

watch(open, (visible, _, onCleanup) => {
  if (!visible || !anchor) return
  const doc = anchor.ownerDocument
  const dismissOutside = (event: Event) => {
    const path = event.composedPath()
    if (![anchor, trigger.value, panel.value].some(element => element && path.includes(element))) close()
  }
  const dismissOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open.value) return
    event.preventDefault()
    event.stopPropagation()
    if (panel.value?.contains(doc.activeElement)) {
      const opener = trigger.value?.getClientRects().length ? trigger.value : anchor
      opener?.focus({ preventScroll: true })
    }
    close()
  }
  doc.addEventListener('pointerdown', dismissOutside, true)
  doc.addEventListener('focusin', dismissOutside, true)
  doc.addEventListener('keydown', dismissOnEscape, true)
  onCleanup(() => {
    doc.removeEventListener('pointerdown', dismissOutside, true)
    doc.removeEventListener('focusin', dismissOutside, true)
    doc.removeEventListener('keydown', dismissOnEscape, true)
  })
})
onScopeDispose(cancelTimer)
</script>

<template>
  <button
    v-if="supported" ref="trigger" class="palm-ui-link-preview__trigger" type="button"
    :aria-label="messages.preview" :aria-expanded="open" :aria-controls="open ? id : undefined"
    @pointerenter="onEnter" @pointerleave="onLeave" @click="toggle"
  >
    <IconLink aria-hidden="true" />
  </button>
  <slot />
  <span
    v-if="open" :id="id" ref="panel" class="palm-ui-link-preview__popup" popover="manual"
    role="group" :aria-label="messages.preview" :style="style"
    @pointerenter="onEnter" @pointerleave="onLeave"
  >
    <span ref="content" class="palm-ui-link-preview__content">
      <span class="palm-ui-link-preview__row">
        <a class="palm-ui-link-preview__address" :href="address" target="_blank" rel="noopener" :title="address">
          <IconWorld aria-hidden="true" />
          <span class="palm-ui-link-preview__text">{{ address }}</span>
          <IconArrowUpRight aria-hidden="true" />
        </a>
        <button type="button" class="palm-ui-link-preview__copy" :aria-label="messages.copy" @click="copy">
          <IconCheck v-if="copyStatus === 'copied'" aria-hidden="true" />
          <IconCopy v-else aria-hidden="true" />
        </button>
      </span>
      <span role="status" :class="{ 'palm-ui-link-preview__sr-only': copyStatus !== 'copyError' }">
        {{ copyStatus ? messages[copyStatus] : '' }}
      </span>
    </span>
  </span>
</template>
