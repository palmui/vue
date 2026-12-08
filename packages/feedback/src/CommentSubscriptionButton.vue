<script setup lang="ts">
import { IconBell } from '@tabler/icons-vue'
import { shallowRef, watch } from 'vue'
import { IconButton } from '@palmui/vue-primitives'

const { label = 'Подписка на комментарии', pending = false, disabled = false, animate = true } = defineProps<{
  label?: string
  pending?: boolean
  disabled?: boolean
  animate?: boolean
}>()
const subscribed = defineModel<boolean>({ default: false })
const revision = shallowRef(0)
const ringing = shallowRef(false)

watch([subscribed, () => animate], ([active, motion], [previous]) => {
  ringing.value = motion && active !== previous && typeof window !== 'undefined'
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (ringing.value) revision.value++
})

function toggle() {
  if (!disabled && !pending) subscribed.value = !subscribed.value
}
</script>

<template>
  <IconButton class="palm-ui-comment-subscription" effect="scale-fill" :label="label" :disabled="disabled || pending"
    :aria-pressed="subscribed" :aria-busy="pending || undefined" @click="toggle">
    <IconBell :key="revision" class="palm-ui-comment-subscription__icon" :data-ringing="ringing || undefined"
      aria-hidden="true" @animationend="ringing = false" />
  </IconButton>
</template>
