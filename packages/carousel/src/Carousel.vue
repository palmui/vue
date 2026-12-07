<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-vue'
import type { AutoScrollPlugin, AutoScrollState, Carousel as CarouselEngine, CarouselPlugin, ControlsPlugin, SlideData } from '@shelamkoff/carousel'
import { carouselOptions, createCarouselSlide, withCarouselArrowLayout, type CarouselProps } from '@palmui/carousel'

const props = withDefaults(defineProps<CarouselProps>(), {
  label: 'Carousel',
  arrows: 'auto',
  arrowPosition: 'inside',
  indicator: 'dots',
  thumbnailPosition: 'bottom',
  progress: 'none',
  orientation: 'horizontal',
  layout: 'standard',
  slidesPerView: 1,
  slidesPerScroll: 1,
  gap: 12,
  transition: 'slide',
  transitionDuration: 400,
  mouseDrag: true,
  autoplayMode: 'interval',
  interval: 7000,
  scrollDirection: 'forward',
  pauseOnHover: true,
  pauseOnFocus: true,
})
const host = useTemplateRef('host')
const engine = shallowRef<CarouselEngine>()
const controls = shallowRef<ControlsPlugin>()
const autoScroll = shallowRef<AutoScrollPlugin>()
const scrollState = shallowRef<AutoScrollState>()
const scrollControls = shallowRef<HTMLElement>()
const ready = shallowRef(false)
const playing = shallowRef(false)
const currentId = shallowRef<string>()
const currentIndex = computed(() => Math.max(0, props.items.findIndex(item => item.id === currentId.value)))
const current = computed(() => props.items[currentIndex.value])
const normalized = computed(() => carouselOptions(props))
const expanding = computed(() => normalized.value.expanding)
const showArrows = computed(() => normalized.value.showArrows)
const interval = computed(() => normalized.value.interval)
const indicator = computed(() => normalized.value.indicator)
const navigation = computed(() => normalized.value.navigation)
const thumbnailPosition = computed(() => normalized.value.thumbnailPosition)
const controlOptions = computed(() => normalized.value.controls)
const continuousOptions = computed(() => normalized.value.continuous)
const engineOptions = computed(() => normalized.value.engine)

watch([host, () => props.items.map(item => ({ ...item })), expanding, showArrows, navigation, thumbnailPosition,
  () => props.autoplay, () => props.autoplayMode, interval, () => props.pauseOnHover, () => props.pauseOnFocus, () => props.pauseOnInteraction,
  () => props.mouseDrag, () => props.parallax],
async ([element, items, expand, arrows, nav, thumbPosition, autoplay, mode, delay, pauseOnHover, pauseOnFocus, pauseOnInteraction, mouseDrag, parallax], _, onCleanup) => {
  if (!element || !items.length) return

  let cancelled = false
  onCleanup(() => {
    cancelled = true
    engine.value?.destroy()
    engine.value = undefined
    controls.value = undefined
    autoScroll.value = undefined
    scrollState.value = undefined
    scrollControls.value = undefined
    ready.value = false
    playing.value = false
  })

  const { Carousel: Engine, createArrows, createAutoplay, createAutoScroll, createControls, createDots,
    createKeyboard, createParallax, createSwipe, createThumbnails } = await import('@shelamkoff/carousel')
  if (cancelled) return

  const startIndex = Math.max(0, items.findIndex(item => item.id === currentId.value))
  const slides: SlideData[] = items.map((item, index) => ({
    id: item.id,
    content: () => createCarouselSlide(element.ownerDocument, item, index === startIndex, expand),
    ...(nav === 'thumbnails' ? { thumb: item.thumbnail ?? item.src } : {}),
  }))
  const reducedMotion = element.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches
  const plugins: CarouselPlugin[] = [createKeyboard(), createSwipe({ mouse: mouseDrag })]
  if (arrows && items.length > 1) plugins.push(withCarouselArrowLayout(createArrows()))
  if (items.length > 1 && nav === 'dots') plugins.push(createDots())
  if (items.length > 1 && nav === 'thumbnails') plugins.push(createThumbnails({ position: thumbPosition }))
  if (parallax && !reducedMotion) plugins.push(createParallax({ factor: 0.08 }))
  const canPlay = autoplay && items.length > 1
  const continuous = canPlay && mode === 'continuous'
    ? createAutoScroll({ ...continuousOptions.value, pauseOnHover, pauseOnFocus, pauseOnInteraction }) : undefined
  const player = canPlay && mode === 'interval'
    ? createAutoplay({ interval: delay, pauseOnHover, pauseOnFocus, pauseOnInteraction }) : undefined
  const playback = continuous ? undefined : createControls(controlOptions.value)
  if (continuous) plugins.push(continuous)
  if (player) plugins.push(player)
  if (playback) plugins.push(playback)
  const carousel = new Engine(element, slides, { ...engineOptions.value, startIndex, plugins })
  engine.value = carousel
  controls.value = playback
  autoScroll.value = continuous
  scrollControls.value = continuous ? element.querySelector<HTMLElement>(':scope > .carousel') ?? undefined : undefined
  if (player && reducedMotion) player.stop()
  const syncSelection = () => { currentId.value = items[carousel.getRealIndex()]?.id }
  syncSelection()
  scrollState.value = continuous?.getState()
  playing.value = scrollState.value?.active ?? player?.isActive() ?? false
  carousel.on('slide:change', syncSelection)
  carousel.on('resize', syncSelection)
  carousel.on('autoplay:state', state => { playing.value = state.active })
  carousel.on('autoscroll:state', state => {
    scrollState.value = state
    playing.value = state.active
  })
  ready.value = true
}, { flush: 'post' })

watch(engineOptions, options => engine.value?.update(options), { flush: 'post' })
watch(controlOptions, options => controls.value?.update(options), { flush: 'post' })
watch(continuousOptions, options => autoScroll.value?.update(options), { flush: 'post' })
</script>

<template>
  <div v-if="current" class="palm-ui-carousel" :data-indicator="indicator" :data-arrows="arrows" :data-arrow-position="arrowPosition">
    <div v-if="!ready" class="palm-ui-carousel__media">
      <img :src="current.src" :alt="current.alt" decoding="async" />
    </div>
    <div ref="host" />
    <Teleport v-if="scrollControls && scrollState" :to="scrollControls">
      <div class="carousel__controls" role="group" :aria-label="labels?.controls ?? 'Carousel controls'">
        <button type="button" class="carousel__play-pause" :disabled="scrollState.reducedMotion"
          :aria-label="playing ? labels?.pause ?? 'Pause continuous scrolling' : labels?.play ?? 'Play continuous scrolling'"
          @click="autoScroll?.toggle()">
          <IconPlayerPauseFilled v-if="playing" class="carousel__play-pause-icon" aria-hidden="true" />
          <IconPlayerPlayFilled v-else class="carousel__play-pause-icon" aria-hidden="true" />
        </button>
        <span v-if="controlOptions.counter" class="carousel__counter" :aria-label="`${labels?.counter ?? 'Slide'} ${currentIndex + 1} / ${items.length}`">
          {{ currentIndex + 1 }} / {{ items.length }}
        </span>
      </div>
    </Teleport>
    <div v-if="current.title || current.description" class="palm-ui-carousel__caption" :class="{ 'palm-ui-carousel__caption--visually-hidden': expanding && ready }" :aria-live="playing ? 'off' : 'polite'" aria-atomic="true">
      <p v-if="current.title" class="palm-ui-carousel__title">{{ current.title }}</p>
      <p v-if="current.description" class="palm-ui-carousel__description">{{ current.description }}</p>
    </div>
  </div>
</template>
