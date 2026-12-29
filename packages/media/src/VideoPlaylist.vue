<script setup lang="ts">
import { computed, nextTick, reactive, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { localActiveElement, focusIsLost } from './focus.js'
import { IconMovie, IconPlayerPlayFilled } from '@tabler/icons-vue'
import VideoEmbed from './VideoEmbed.vue'
import { activeVideoItem, videoPlaylistRows, videoPlaylistCountLabel, revealVideoPlaylistRow, type VideoPlaylistProps, type VideoEmbedProps } from '@palmui/media'

const props = withDefaults(defineProps<VideoPlaylistProps>(), { title: 'Playlist', layout: 'side' })
const emit = defineEmits<{ 'update:modelValue': [id: string] }>()
const localSelection = shallowRef(props.defaultValue)
const headingId = useId()
const list = useTemplateRef<HTMLUListElement>('list')
const root = useTemplateRef<HTMLElement>('root')
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const failedThumbnails = reactive(new Set<string>())

const rows = computed(() => videoPlaylistRows(props.items))
const active = computed(() => activeVideoItem(props.items, props.modelValue ?? localSelection.value))
const countLabel = computed(() => videoPlaylistCountLabel(props.items.length, props.formatCount))
const playerProps = computed<VideoEmbedProps | undefined>(() => {
  const item = active.value
  if (!item) return
  return {
    src: item.src, title: item.title,
    ...(item.provider !== undefined ? { provider: item.provider } : {}),
    ...(item.poster !== undefined ? { poster: item.poster } : {}),
    ...(item.duration !== undefined ? { duration: item.duration } : {}),
    ...(props.mode !== undefined ? { mode: props.mode } : {}),
    ...(props.ratio !== undefined ? { ratio: props.ratio } : {}),
    ...(props.labels !== undefined ? { labels: props.labels } : {}),
  }
})
watch(rows, value => {
  const live = new Set(value.map(row => row.thumbnail))
  for (const url of failedThumbnails) if (!live.has(url)) failedThumbnails.delete(url)
}, { flush: 'sync' })

function hideFailedThumbnail(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  const url = image.getAttribute('src')
  if (image.isConnected && url && rows.value.some(row => row.thumbnail === url)) failedThumbnails.add(url)
}

function select(id: string) {
  if (id === active.value?.id) return
  if (props.modelValue === undefined) localSelection.value = id
  emit('update:modelValue', id)
}

function reveal(preserveFocus = true) {
  const viewport = list.value
  const row = viewport?.querySelector<HTMLElement>('[aria-current="true"]')
  if (viewport && row) revealVideoPlaylistRow(viewport, row, props.layout, preserveFocus)
}

watch([rows, () => active.value?.id], ([, nextId], [, previousId], onCleanup) => {
  const host = root.value
  if (!host) return
  const focused = localActiveElement(host)
  if (!focused || !host.contains(focused)) return
  const row = list.value?.contains(focused) && focused.closest<HTMLButtonElement>('.palm-ui-video-playlist__row')
  const replacedPlayer = previousId !== nextId && Boolean(focused.closest('.palm-ui-video-embed'))
  if (!row && !replacedPlayer) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  void nextTick(() => {
    if (cancelled || root.value !== host || !focusIsLost(host)) return
    const target = row && row.isConnected && host.contains(row) ? row
      : list.value?.querySelector<HTMLElement>('[aria-current="true"]') ?? heading.value
    target?.focus({ preventScroll: true })
  })
})
watch([() => active.value?.id, list, () => props.layout, rows], ([id], [previous]) => {
  reveal(id === previous)
}, { flush: 'post' })
watch(list, (viewport, _, onCleanup) => {
  const Observer = viewport?.ownerDocument.defaultView?.ResizeObserver
  if (!viewport || !Observer) return
  const observer = new Observer(() => reveal())
  observer.observe(viewport)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <div ref="root" class="palm-ui-video-playlist" :data-layout="layout">
    <div class="palm-ui-video-playlist__layout">
      <VideoEmbed
        v-if="active && playerProps"
        :key="active.id"
        v-bind="playerProps"
      />
      <section class="palm-ui-video-playlist__panel" :aria-labelledby="headingId">
        <header class="palm-ui-video-playlist__header">
          <h2 ref="heading" :id="headingId" tabindex="-1" class="palm-ui-video-playlist__title">{{ title }}</h2>
          <p class="palm-ui-video-playlist__count">{{ countLabel }}</p>
        </header>
        <ul v-if="rows.length" ref="list" class="palm-ui-video-playlist__list" role="list">
          <li v-for="{ item, thumbnail, duration } in rows" :key="item.id" class="palm-ui-video-playlist__item">
            <button
              type="button"
              class="palm-ui-video-playlist__row"
              :aria-current="item.id === active?.id ? 'true' : undefined"
              @click="!$event.defaultPrevented && select(item.id)"
            >
              <span class="palm-ui-video-playlist__marker" aria-hidden="true">
                <IconPlayerPlayFilled v-if="item.id === active?.id" :size="14" />
              </span>
              <span class="palm-ui-video-playlist__name">{{ item.title }}</span>
              <span class="palm-ui-video-playlist__thumbnail">
                <img
                  v-if="thumbnail && !failedThumbnails.has(thumbnail)"
                  :key="thumbnail"
                  :src="thumbnail"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  @error="hideFailedThumbnail"
                />
                <IconMovie v-else :size="20" aria-hidden="true" />
                <span v-if="duration" class="palm-ui-video-playlist__duration">{{ duration }}</span>
              </span>
            </button>
          </li>
        </ul>
        <p v-else class="palm-ui-video-playlist__empty">{{ labels?.empty ?? 'No videos' }}</p>
      </section>
    </div>
  </div>
</template>
