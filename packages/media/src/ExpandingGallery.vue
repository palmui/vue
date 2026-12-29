<script setup lang="ts">
import { computed, nextTick, reactive, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { expandedGalleryId, galleryFocusIndex, imagePreviewPointer, resolveImageSource, validateGalleryItems, type ExpandingGalleryProps } from '@palmui/media'

const props = withDefaults(defineProps<ExpandingGalleryProps>(), {
  orientation: 'horizontal',
  label: 'Expandable panels',
  animate: true,
})
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
const localValue = shallowRef(props.defaultValue)
const descriptionId = useId()
const root = useTemplateRef<HTMLElement>('root')
const failedImages = reactive(new Set<string>())
let restoring: HTMLButtonElement | undefined
const expanded = computed(() => expandedGalleryId(props.items, props.modelValue ?? localValue.value))
const sources = computed(() => { validateGalleryItems(props.items); return new Map(props.items.map(item => [item.id, resolveImageSource(item.image)])) })
watch(sources, value => {
  const live = new Set(value.values())
  for (const source of failedImages) if (!live.has(source)) failedImages.delete(source)
}, { flush: 'sync' })

watch(() => props.items, async (_, __, onCleanup) => {
  const host = root.value
  const focused = host && activeElementInTree(host)
  const panel = focused?.closest<HTMLButtonElement>('[data-gallery-key]')
  if (!host || !panel || !host.contains(panel)) return
  const key = panel.dataset.galleryKey
  let cancelled = false
  onCleanup(() => { cancelled = true })
  await nextTick()
  if (cancelled || root.value !== host || !canRestoreFocus(host)) return
  const panels = [...host.querySelectorAll<HTMLButtonElement>('[data-gallery-key]')]
  const target = panels.find(button => button.dataset.galleryKey === key)
    ?? panels.find(button => button.dataset.galleryKey === expanded.value)
  restoring = target
  try { target?.focus({ preventScroll: true }) }
  finally { restoring = undefined }
})

function activate(id: string) {
  if (id === expanded.value) return
  if (props.modelValue === undefined) localValue.value = id
  emit('update:modelValue', id)
}

function hover(event: PointerEvent, id: string) {
  if (imagePreviewPointer(event)) activate(id)
}

function moveFocus(event: KeyboardEvent, index: number) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const group = (event.currentTarget as HTMLButtonElement).parentElement
  if (!group) return
  const next = galleryFocusIndex(event.key, index, props.items.length, group.ownerDocument.defaultView?.getComputedStyle(group))
  if (next === undefined) return
  event.preventDefault()
  group.querySelectorAll<HTMLButtonElement>(':scope > button')[next]?.focus()
}

function hideFailedImage(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  const source = image.getAttribute('src')
  if (image.isConnected && source && [...sources.value.values()].includes(source)) failedImages.add(source)
}
</script>

<template>
  <div v-if="items.length" ref="root" class="palm-ui-expanding-gallery" :data-orientation="orientation" :data-static="!animate || undefined">
    <div class="palm-ui-expanding-gallery__viewport">
      <div class="palm-ui-expanding-gallery__panels" role="group" :aria-label="label" :style="{ '--palm-ui-expanding-gallery-count': items.length }">
        <button
          v-for="(item, index) in items"
          :key="item.id"
          :data-gallery-key="item.id"
          type="button"
          class="palm-ui-expanding-gallery__panel"
          :aria-label="item.title"
          :aria-pressed="expanded === item.id"
          :aria-describedby="expanded === item.id && item.description ? `${descriptionId}-${index}` : undefined"
          @pointerenter="hover($event, item.id)"
          @focus="$event.currentTarget !== restoring && activate(item.id)"
          @click="!$event.defaultPrevented && activate(item.id)"
          @keydown="moveFocus($event, index)"
        >
          <img
            v-if="sources.get(item.id) && !failedImages.has(sources.get(item.id)!)"
            :key="sources.get(item.id)"
            :src="sources.get(item.id)"
            :style="{ objectPosition: item.imagePosition }"
            class="palm-ui-expanding-gallery__image"
            alt=""
            loading="lazy"
            decoding="async"
            draggable="false"
            @error="hideFailedImage"
          />
          <span class="palm-ui-expanding-gallery__caption">
            <span class="palm-ui-expanding-gallery__title">{{ item.title }}</span>
            <span v-if="item.description" class="palm-ui-expanding-gallery__detail" :aria-hidden="expanded !== item.id || undefined">
              <span :id="`${descriptionId}-${index}`" class="palm-ui-expanding-gallery__description">{{ item.description }}</span>
            </span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>
