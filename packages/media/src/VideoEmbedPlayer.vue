<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { mountVideoPlayer, type VideoPlayerBinding, type VideoSource, type VideoEmbedMode, type VideoEmbedRatio } from '@palmui/media'

const props = defineProps<{
  source: VideoSource
  mode: VideoEmbedMode
  title: string
  ratio: VideoEmbedRatio
  focus: boolean
  pending: boolean
}>()
const emit = defineEmits<{ reveal: []; unavailable: [] }>()
const host = useTemplateRef<HTMLElement>('host')
let binding: VideoPlayerBinding | undefined

onMounted(() => {
  const container = host.value
  if (!container) return
  try {
    const current = mountVideoPlayer(container, {
      source: props.source,
      mode: props.mode,
      title: props.title,
      ratio: props.ratio,
    })
    binding = current
    if (!props.pending && props.focus) current.focus()
    void current.ready.then(result => {
      if (binding !== current || result === 'disposed') return
      if (result === 'unavailable') emit('unavailable')
      else if (props.pending) emit('reveal')
    })
  } catch {
    emit('unavailable')
  }
})

watch(() => props.ratio, ratio => binding?.setRatio(ratio))
watch(() => props.title, title => binding?.setTitle(title))
watch(() => props.pending, pending => {
  if (!pending && props.focus) binding?.focus()
}, { flush: 'post' })
onBeforeUnmount(() => {
  const current = binding
  binding = undefined
  current?.destroy()
})
</script>

<template>
  <!-- Vue owns only the wrapper; the common player owns its entire subtree. -->
  <div ref="host" class="palm-ui-video-embed__playback" />
</template>
