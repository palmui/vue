<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { IconLoader2, IconPlayerPlayFilled } from '@tabler/icons-vue'
import VideoEmbedPlayer from './VideoEmbedPlayer.vue'
import { localActiveElement, focusIsLost } from './focus.js'
import { formatVideoDuration, resolveVideoSource, type VideoEmbedProps, type VideoEmbedProvider } from '@palmui/media'

const { src, mode = 'native', provider, title, showTitle = false, poster, duration, ratio = '16:9', labels } = defineProps<VideoEmbedProps>()
const active = defineModel<boolean>('active', { default: false })
const emit = defineEmits<{ play: [context: { provider: VideoEmbedProvider; src: string }] }>()
const source = computed(() => resolveVideoSource(src, provider))
const posterSrc = computed(() => poster?.trim() || source.value?.poster)
const titleText = computed(() => title?.trim())
const displayTitle = computed(() => titleText.value || 'Video')
const formattedDuration = computed(() => formatVideoDuration(duration))
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const figure = useTemplateRef<HTMLElement>('figure')
const unavailable = shallowRef(false)
const revealed = shallowRef(false)
const pending = computed(() => Boolean(source.value) && active.value && mode !== 'native' && !revealed.value)
const showCover = computed(() => !active.value || pending.value)
const loadingLabel = computed(() => labels?.loading ?? 'Loading video…')
const focusPlayer = shallowRef(false)
const posterFailed = shallowRef(false)

function resetPlayer() {
  revealed.value = false
  focusPlayer.value = false
}

watch(active, (value, _, onCleanup) => {
  if (value) return
  const root = figure.value
  const restore = Boolean(root && root.contains(localActiveElement(root)))
  resetPlayer()
  let cancelled = false
  onCleanup(() => { cancelled = true })
  if (restore && root) void nextTick(() => {
    if (!cancelled && figure.value === root && !active.value && focusIsLost(root)) trigger.value?.focus({ preventScroll: true })
  })
}, { flush: 'sync' })
watch([() => source.value?.src, () => source.value?.provider, () => mode, active], (next, previous) => {
  const [oldSrc, oldProvider, oldMode, wasActive] = previous
  if (next[0] === oldSrc && next[1] === oldProvider && next[2] === oldMode) return
  // A controlled active model may be updated by its parent only after the
  // keyed old player has already unmounted. Capture focus before that patch.
  const root = figure.value
  const restore = Boolean(root && root.contains(localActiveElement(root)))
  resetPlayer()
  unavailable.value = false
  // A fresh activation in the same parent update belongs to the new source.
  if (active.value && (wasActive || !source.value)) active.value = false
  if (restore && root) void nextTick(() => {
    if (figure.value === root && !active.value && focusIsLost(root)) trigger.value?.focus({ preventScroll: true })
  })
})
watch(posterSrc, () => { posterFailed.value = false })

function rememberTriggerFocus() {
  const button = trigger.value
  focusPlayer.value = Boolean(button && localActiveElement(button) === button)
}

function activate(event: MouseEvent) {
  if (event.defaultPrevented || !source.value || unavailable.value || active.value) return
  trigger.value?.focus({ preventScroll: true })
  rememberTriggerFocus()
  active.value = true
  emit('play', { provider: source.value.provider, src })
}

function showPlayer() {
  if (!pending.value) return
  rememberTriggerFocus()
  revealed.value = true
}

function playerUnavailable() {
  unavailable.value = true
  revealed.value = true
  if (active.value) active.value = false
}

function posterError(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  if (image.isConnected && image.getAttribute('src') === posterSrc.value) posterFailed.value = true
}

function disableLeavingTrigger(element: Element) {
  element.setAttribute('inert', '')
}
</script>

<template>
  <figure ref="figure" class="palm-ui-video-embed" :data-ratio="ratio" :data-provider="source?.provider" :data-loading="pending || undefined">
    <div class="palm-ui-video-embed__frame">
      <VideoEmbedPlayer
        v-if="active && source && !unavailable"
        :key="`${mode}:${source.provider}:${source.src}`"
        :source="source"
        :mode="mode"
        :title="displayTitle"
        :ratio="ratio"
        :focus="focusPlayer"
        :pending="pending"
        @reveal="showPlayer"
        @unavailable="playerUnavailable"
      />
      <Transition name="palm-ui-video-embed-poster">
        <img
          v-if="source && !unavailable && showCover && posterSrc && !posterFailed"
          :key="posterSrc"
          class="palm-ui-video-embed__poster"
          :src="posterSrc"
          alt=""
          loading="lazy"
          decoding="async"
          @error="posterError"
        />
      </Transition>
      <Transition name="palm-ui-video-embed-trigger" @before-leave="disableLeavingTrigger">
        <button
          v-if="source && !unavailable && showCover"
          ref="trigger"
          type="button"
          class="palm-ui-video-embed__play"
          :aria-disabled="pending || undefined"
          :aria-label="pending ? loadingLabel : (labels?.play ?? `Play video: ${displayTitle}`)"
          @click="activate"
        >
          <span class="palm-ui-video-embed__play-face" aria-hidden="true">
            <IconLoader2 v-if="pending" :size="36" class="palm-ui-video-embed__spinner" />
            <IconPlayerPlayFilled v-else :size="36" />
          </span>
        </button>
      </Transition>
      <span v-if="source && !unavailable && showCover && formattedDuration" class="palm-ui-video-embed__duration">{{ formattedDuration }}</span>
      <span v-if="pending" class="palm-ui-video-embed__sr-only" role="status">{{ loadingLabel }}</span>
      <p v-if="!source || unavailable" class="palm-ui-video-embed__status" role="status">{{ labels?.unavailable ?? 'Video unavailable' }}</p>
    </div>
    <figcaption v-if="showTitle && titleText" class="palm-ui-video-embed__title">{{ titleText }}</figcaption>
  </figure>
</template>
