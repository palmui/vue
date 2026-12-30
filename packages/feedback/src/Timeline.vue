<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { useTimelineFocus } from './useTimelineFocus.js'
import { groupTimelineEvents, toggleTimelineKey, timelineLabels } from '@palmui/feedback'
import { IconAlertCircle, IconCheck, IconChevronDown, IconPointFilled } from '@tabler/icons-vue'
import { Avatar } from '@palmui/vue-primitives'
import { Button } from '@palmui/vue-primitives'
import type { TimelineEvent, TimelineProps } from './timeline.types.js'

const { items, variant = 'activity', groupByDay = undefined, stickyDays = false, timePosition = 'inline',
  locale = 'ru', timeZone, now, defaultExpandedKeys = [], loading = false, hasMore = false,
  labels } = defineProps<TimelineProps>()
const expandedKeys = defineModel<readonly string[] | undefined>('expandedKeys')
const emit = defineEmits<{ 'load-more': [] }>()
interface EventContext {
  item: TimelineEvent
  expanded: boolean
}
defineSlots<{
  marker?(context: EventContext): unknown
  title?(context: EventContext): unknown
  description?(context: EventContext): unknown
  details?(context: EventContext): unknown
  empty?(): unknown
  footer?(context: { loading: boolean; loadMore: () => void }): unknown
}>()

const copy = computed(() => ({ ...timelineLabels, ...labels }))
const instanceId = useId()
const localKeys = shallowRef(defaultExpandedKeys)
const expanded = computed(() => new Set(expandedKeys.value ?? localKeys.value))
const grouped = computed(() => groupByDay ?? variant === 'feed')
const groups = computed(() => groupTimelineEvents(items, { groupByDay: grouped.value, locale, timeZone, now }))

const detailsId = (id: string) => `${instanceId}-details-${encodeURIComponent(id)}`
const expandable = (item: TimelineEvent) => item.expandable ?? Boolean(item.details)
const context = (item: TimelineEvent) => ({ item, expanded: expanded.value.has(item.id) })

function toggle(id: string) {
  localKeys.value = toggleTimelineKey(expanded.value, id)
  expandedKeys.value = localKeys.value
}
function loadMore() {
  if (!loading && hasMore) emit('load-more')
}

useTimelineFocus(() => loading, () => hasMore, expanded)
</script>

<template>
  <div ref="root" class="palm-ui-timeline" :data-variant="variant" :data-time-position="timePosition" :aria-busy="loading || undefined">
    <section v-for="([key, group], index) in groups" :key="key ?? 'ungrouped'" class="palm-ui-timeline__group"
      :aria-labelledby="group.label ? `${instanceId}-day-${index}` : undefined">
      <h3 v-if="group.label" :id="`${instanceId}-day-${index}`" class="palm-ui-timeline__day" :data-sticky="stickyDays || undefined">{{ group.label }}</h3>
      <ol class="palm-ui-timeline__list" role="list">
        <li v-for="{ item, date, time } in group.entries" :key="item.id" class="palm-ui-timeline__event" :data-event-id="item.id"
          :data-status="item.status" :aria-current="item.status === 'current' ? 'step' : undefined">
          <div class="palm-ui-timeline__marker" aria-hidden="true">
            <slot name="marker" v-bind="context(item)">
              <Avatar v-if="variant === 'feed' && item.actor" :src="item.avatar" :name="item.actor" size="sm" />
              <IconCheck v-else-if="item.status === 'complete'" :size="14" />
              <IconAlertCircle v-else-if="item.status === 'error'" :size="14" />
              <IconPointFilled v-else-if="item.status !== 'upcoming'" :size="14" />
            </slot>
          </div>
          <time v-if="date" class="palm-ui-timeline__time" :datetime="date.toISOString()">{{ time }}</time>
          <div class="palm-ui-timeline__body">
            <button v-if="expandable(item)" type="button" class="palm-ui-timeline__trigger"
              :aria-expanded="expanded.has(item.id)" :aria-controls="detailsId(item.id)" @click="!$event.defaultPrevented && toggle(item.id)">
              <slot name="title" v-bind="context(item)">{{ item.title }}</slot>
              <IconChevronDown :size="16" aria-hidden="true" />
            </button>
            <div v-else class="palm-ui-timeline__title" tabindex="-1"><slot name="title" v-bind="context(item)">{{ item.title }}</slot></div>
            <span v-if="item.status" class="palm-ui-timeline__status">{{ copy[item.status] }}</span>
            <div v-if="item.description || $slots.description" class="palm-ui-timeline__description">
              <slot name="description" v-bind="context(item)">{{ item.description }}</slot>
            </div>
            <Transition name="palm-ui-timeline-details">
              <div v-if="expandable(item)" v-show="expanded.has(item.id)" :inert="!expanded.has(item.id)" :id="detailsId(item.id)" class="palm-ui-timeline__details">
                <slot name="details" v-bind="context(item)">{{ item.details }}</slot>
              </div>
            </Transition>
          </div>
        </li>
      </ol>
    </section>
    <p v-if="loading" ref="message" class="palm-ui-timeline__message" role="status" tabindex="-1">{{ copy.loading }}</p>
    <div v-else-if="!items.length" ref="message" class="palm-ui-timeline__message" tabindex="-1"><slot name="empty">{{ copy.empty }}</slot></div>
    <slot name="footer" :loading="loading" :load-more="loadMore">
      <Button v-if="hasMore" ref="more" size="sm" variant="secondary" :disabled="loading" @click="!$event.defaultPrevented && loadMore()">{{ copy.loadMore }}</Button>
    </slot>
  </div>
</template>
