<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { notificationCount } from '@palmui/feedback'
import { IconButton } from '@palmui/vue-primitives'
import type { FeedbackSize, Tone } from '@palmui/vue-primitives'

const { count = 0, max = 99, size = 'md', tone = 'red', disabled = false, animate = true, label = 'Уведомления', unreadLabel = 'непрочитанных' } = defineProps<{
  count?: number
  max?: number
  size?: FeedbackSize
  tone?: Tone
  disabled?: boolean
  animate?: boolean
  label?: string
  unreadLabel?: string
}>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const notification = computed(() => notificationCount(count, max))
const unread = computed(() => notification.value.unread)
const limit = computed(() => notification.value.limit)
const badge = computed(() => notification.value.badge)
const revision = shallowRef(0)
const ringing = shallowRef(false)
const previousBadge = shallowRef<string>()
const ringDuration = 1000
watch([unread, () => animate], ([value, motion], [previous], onCleanup) => {
  ringing.value = motion && value > previous
  previousBadge.value = undefined
  if (!ringing.value) return
  const before = notificationCount(previous, limit.value).badge
  if (previous > 0 && before !== badge.value) previousBadge.value = before
  revision.value++
  const timer = setTimeout(() => {
    ringing.value = false
    previousBadge.value = undefined
  }, ringDuration)
  onCleanup(() => clearTimeout(timer))
})
</script>

<template>
  <IconButton class="palm-ui-notification-bell" variant="secondary" :size="size" :disabled="disabled"
    :style="{ '--palm-ui-bell-ring-duration': `${ringDuration}ms` }"
    :label="`${label}, ${unreadLabel}: ${unread}`" @click="emit('click', $event)">
    <span :key="revision" class="palm-ui-notification-bell__glyph" :data-ring="ringing || undefined">
      <svg class="palm-ui-notification-bell__body" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 5-1.5 6.5-3 8a.6.6 0 0 0 .4 1h17.2a.6.6 0 0 0 .4-1c-1.5-1.5-3-3-3-8Z" />
        <path class="palm-ui-notification-bell__clapper" d="M10 21a2.2 2.2 0 0 0 4 0" />
      </svg>
      <svg v-if="ringing" class="palm-ui-notification-bell__waves" :class="`palm-ui-tone--${tone}`" viewBox="0 0 24 24"
        fill="none" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
        <path d="M3.2 4C1.8 5.4 1.1 7.1 1 9" />
        <path d="M20.8 4c1.4 1.4 2.1 3.1 2.2 5" />
      </svg>
    </span>
    <span v-if="unread" :key="revision" class="palm-ui-notification-bell__count" :class="`palm-ui-tone--${tone}`"
      :data-ring="ringing || undefined" aria-hidden="true">
      <span class="palm-ui-notification-bell__reel" :data-rolling="previousBadge !== undefined || undefined">
        <span v-if="previousBadge !== undefined" class="palm-ui-notification-bell__digit palm-ui-notification-bell__digit--previous">{{ previousBadge }}</span>
        <span class="palm-ui-notification-bell__digit">{{ badge }}</span>
      </span>
    </span>
  </IconButton>
</template>
