<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconClock, IconEye, IconPlayerPlayFilled } from '@tabler/icons-vue'
import { Dialog } from '@palmui/vue-modal'
import VideoEmbed from './VideoEmbed.vue'
import { localActiveElement, focusIsLost } from './focus.js'
import { videoCardPresentation, type VideoCardProps, type VideoEmbedProps } from '@palmui/media'

const props = defineProps<VideoCardProps>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const card = useTemplateRef<HTMLElement>('card')
// Vue exposes absent props as undefined; the independent contract uses omitted optionals.
const presentation = computed(() => videoCardPresentation({
  title: props.title,
  ...(props.src !== undefined ? { src: props.src } : {}),
  ...(props.provider !== undefined ? { provider: props.provider } : {}),
  ...(props.variant !== undefined ? { variant: props.variant } : {}),
  ...(props.href !== undefined ? { href: props.href } : {}),
  ...(props.thumbnail !== undefined ? { thumbnail: props.thumbnail } : {}),
  ...(props.duration !== undefined ? { duration: props.duration } : {}),
  ...(props.labels !== undefined ? { labels: props.labels } : {}),
  ...(props.playback !== undefined ? { playback: props.playback } : {}),
  ...(props.layout !== undefined ? { layout: props.layout } : {}),
}))
const variant = computed(() => presentation.value.variant)
const titleId = useId()
const descriptionId = titleId + '-description'
const durationId = titleId + '-duration'
const displayTitle = computed(() => presentation.value.title)
const playLabel = computed(() => presentation.value.playLabel)
const hasSource = computed(() => presentation.value.hasSource)
const source = computed(() => presentation.value.source)
const cardTag = computed(() => presentation.value.tag)
const thumbnailSrc = computed(() => presentation.value.thumbnail)
const thumbnailFailed = shallowRef(false)
const formattedDuration = computed(() => presentation.value.duration)
const inlineActive = shallowRef(false)
const dialogOpen = shallowRef(false)
const usesEmbed = computed(() => Boolean(source.value && (variant.value === 'embed' || variant.value === 'publication' || inlineActive.value)))
const describedBy = computed(() => [
  props.description && descriptionId,
  formattedDuration.value && (!['poster', 'embed'].includes(variant.value) || !usesEmbed.value) && durationId,
].filter(Boolean).join(' ') || undefined)
const watchDescription = computed(() => [titleId, describedBy.value].filter(Boolean).join(' '))
const canShowPlay = computed(() => !inlineActive.value && (Boolean(source.value) || !hasSource.value))
const isOverlay = computed(() => variant.value === 'overlay')
const isPublication = computed(() => variant.value === 'publication')
const isPoster = computed(() => variant.value === 'poster')
const coverPlay = computed(() => variant.value === 'filled')
const showWatch = computed(() => canShowPlay.value && variant.value === 'feature')
const playerProps = computed<VideoEmbedProps>(() => ({
  src: props.src ?? '', title: displayTitle.value,
  ...(props.provider !== undefined ? { provider: props.provider } : {}),
  ...(props.mode !== undefined ? { mode: props.mode } : {}),
  ...(thumbnailSrc.value !== undefined ? { poster: thumbnailSrc.value } : {}),
  ...(!isPublication.value && props.duration !== undefined ? { duration: props.duration } : {}),
  ...(props.labels !== undefined ? { labels: props.labels } : {}),
}))
let opener: HTMLElement | null = null

watch(thumbnailSrc, () => { thumbnailFailed.value = false })
watch([() => props.src, () => props.provider, () => props.mode ?? 'native', () => presentation.value.playback], () => {
  inlineActive.value = false
  dialogOpen.value = false
})

function primaryAction(root: HTMLElement) {
  return root.querySelector<HTMLElement>('button.palm-ui-video-card__tile-icon, button.palm-ui-video-card__trigger, button.palm-ui-video-card__watch, button.palm-ui-video-embed__play:not([inert])') ?? root
}

watch(variant, () => {
  const root = card.value
  if (!root || inlineActive.value || dialogOpen.value) return
  const focused = localActiveElement(root)
  if (!focused || focused === root || focused !== primaryAction(root)) return
  void nextTick(() => {
    if (card.value === root && !inlineActive.value && !dialogOpen.value && focusIsLost(root)) {
      primaryAction(root).focus({ preventScroll: true })
    }
  })
})

function requestPlayback(active: boolean) {
  if (active && presentation.value.playback === 'dialog') {
    if (!dialogOpen.value) {
      const current = card.value ? localActiveElement(card.value) : null
      const view = card.value?.ownerDocument.defaultView
      opener = view && current instanceof view.HTMLElement ? current : null
      dialogOpen.value = true
    }
  } else inlineActive.value = active
}

function playFromCard(event: MouseEvent) {
  if (event.defaultPrevented) return
  if (presentation.value.playback === 'dialog') (event.currentTarget as HTMLButtonElement).focus({ preventScroll: true })
  else card.value?.focus({ preventScroll: true })
  requestPlayback(true)
}

function onCardClick(event: MouseEvent) {
  if (!hasSource.value) emit('click', event)
}

function thumbnailError(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  if (image.isConnected && image.getAttribute('src') === thumbnailSrc.value) thumbnailFailed.value = true
}

function afterDialogClose() {
  const previous = opener
  opener = null
  if (!previous || previous.isConnected) return
  void nextTick(() => {
    const root = card.value
    if (!root || dialogOpen.value) return
    const focused = localActiveElement(root)
    if (!focusIsLost(root) && focused !== root && !focused?.closest('.palm-ui-video-card__dialog')) return
    primaryAction(root).focus({ preventScroll: true })
  })
}
</script>

<template>
  <component
    :is="cardTag"
    ref="card"
    class="palm-ui-video-card"
    :data-layout="presentation.layout"
    :data-variant="variant"
    :data-playing="inlineActive || undefined"
    :data-actionable="!hasSource || undefined"
    :href="cardTag === 'a' ? presentation.href : undefined"
    :type="cardTag === 'button' ? 'button' : undefined"
    :tabindex="hasSource ? -1 : undefined"
    :aria-labelledby="hasSource ? undefined : titleId"
    :aria-describedby="hasSource ? undefined : describedBy"
    @click="onCardClick"
  >
    <div v-if="usesEmbed" class="palm-ui-video-card__media">
      <VideoEmbed v-bind="playerProps" :active="inlineActive" @update:active="requestPlayback" />
    </div>
    <span v-else class="palm-ui-video-card__media palm-ui-video-card__thumbnail">
      <img
        v-if="thumbnailSrc && !thumbnailFailed"
        :key="thumbnailSrc"
        :src="thumbnailSrc"
        alt=""
        width="320"
        height="180"
        loading="lazy"
        decoding="async"
        @error="thumbnailError"
      />
      <component v-if="(isPoster || isOverlay) && canShowPlay" :is="source ? 'button' : 'span'" class="palm-ui-video-card__trigger"
        :type="source ? 'button' : undefined" :aria-describedby="source ? watchDescription : undefined"
        :aria-hidden="source ? undefined : true" @click="source && playFromCard($event)">
        <span class="palm-ui-video-card__poster-watch" :class="{ 'palm-ui-video-card__overlay-watch': isOverlay }">
          <IconPlayerPlayFilled :size="isOverlay ? 18 : 16" aria-hidden="true" />
          {{ labels?.watch ?? 'Watch' }}
        </span>
      </component>
      <button v-else-if="source && coverPlay" type="button" class="palm-ui-video-card__trigger"
        :aria-label="playLabel" :aria-describedby="describedBy" @click="playFromCard">
        <span class="palm-ui-video-card__play" aria-hidden="true"><IconPlayerPlayFilled :size="16" /></span>
      </button>
      <span v-else-if="!hasSource && (coverPlay || variant === 'embed')" class="palm-ui-video-card__play" aria-hidden="true"><IconPlayerPlayFilled :size="16" /></span>
      <span v-else-if="!hasSource && isPublication" class="palm-ui-video-embed__play" aria-hidden="true">
        <span class="palm-ui-video-embed__play-face"><IconPlayerPlayFilled :size="36" /></span>
      </span>
      <span v-else-if="hasSource && !source" class="palm-ui-video-card__status" role="status">{{ labels?.unavailable ?? 'Video unavailable' }}</span>
      <span v-if="formattedDuration && (variant === 'embed' || isPoster)" :id="durationId" class="palm-ui-video-card__duration">{{ formattedDuration }}</span>
    </span>
    <span class="palm-ui-video-card__content">
      <component v-if="variant === 'default' && canShowPlay" :is="source ? 'button' : 'span'" class="palm-ui-video-card__tile-icon"
        :type="source ? 'button' : undefined" :aria-label="source ? playLabel : undefined"
        :aria-describedby="source ? watchDescription : undefined" :aria-hidden="source ? undefined : true"
        @click="source && playFromCard($event)">
        <IconPlayerPlayFilled :size="16" aria-hidden="true" />
      </component>
      <span class="palm-ui-video-card__text">
        <span :id="titleId" class="palm-ui-video-card__title">{{ displayTitle }}</span>
        <span v-if="description || (variant === 'feature' && formattedDuration)" class="palm-ui-video-card__meta">
          <span v-if="description" :id="descriptionId" class="palm-ui-video-card__description">{{ description }}</span>
          <template v-if="variant === 'feature' && formattedDuration">
            <span v-if="description" aria-hidden="true">·</span>
            <span :id="durationId" class="palm-ui-video-card__time">{{ formattedDuration }}</span>
          </template>
        </span>
        <span v-if="isPublication && (formattedDuration || publication?.views)"
          class="palm-ui-video-card__stats">
          <span v-if="publication?.views" class="palm-ui-video-card__time">
            <IconEye :size="16" aria-hidden="true" />{{ publication.views }}
          </span>
          <span v-if="formattedDuration" :id="durationId" class="palm-ui-video-card__time">
            <IconClock :size="16" aria-hidden="true" />{{ formattedDuration }}
          </span>
        </span>
      </span>
      <span v-if="variant === 'default' && formattedDuration" :id="durationId" class="palm-ui-video-card__time palm-ui-video-card__tile-time">{{ formattedDuration }}</span>
      <span v-if="formattedDuration && variant === 'filled'" :id="durationId" class="palm-ui-video-card__duration palm-ui-video-card__duration--meta">
        {{ formattedDuration }}
      </span>
      <span v-if="isOverlay && formattedDuration" :id="durationId" class="palm-ui-video-card__time palm-ui-video-card__cover-time">
        <IconClock :size="16" aria-hidden="true" />{{ formattedDuration }}
      </span>
      <span v-if="showWatch" class="palm-ui-video-card__actions">
        <component :is="source ? 'button' : 'span'" class="palm-ui-button palm-ui-button--secondary palm-ui-video-card__watch"
          :type="source ? 'button' : undefined" :aria-describedby="source ? watchDescription : undefined"
          :aria-hidden="source ? undefined : true" @click="source && playFromCard($event)">
          <span class="palm-ui-button__content">
            <IconPlayerPlayFilled class="palm-ui-button__icon" :size="16" aria-hidden="true" />
            {{ labels?.watch ?? 'Watch' }}
          </span>
        </component>
      </span>
    </span>

    <Dialog v-if="source && presentation.playback === 'dialog'" v-model="dialogOpen" class="palm-ui-video-card__dialog"
      :title="displayTitle" :close-label="labels?.close ?? 'Close video'" width="56rem" @after-close="afterDialogClose">
      <VideoEmbed v-if="dialogOpen" v-bind="playerProps" active />
      <div v-else class="palm-ui-video-embed" :data-provider="source.provider" aria-hidden="true">
        <div class="palm-ui-video-embed__frame" />
      </div>
    </Dialog>
  </component>
</template>
