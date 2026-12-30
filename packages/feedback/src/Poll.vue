<script setup lang="ts">
import { computed, nextTick, onBeforeUpdate, onUpdated, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { canRestoreFocus } from '@palmui/core'
import { IconCheck } from '@tabler/icons-vue'
import { calculatePollResults, canVoteInPoll, DEFAULT_POLL_LABELS } from '@palmui/feedback'
import type { PollOption, PollOptionSlot, PollProps } from './poll.types.js'

const { question, options, modelValue, defaultValue = null, showResults = false, disabled = false,
  pending = false, animate = true, size = 'md', tone = 'accent', locale = 'ru', labels } = defineProps<PollProps>()
const emit = defineEmits<{ 'update:modelValue': [id: string | null]; vote: [id: string, option: PollOption] }>()
defineSlots<{
  option?(scope: PollOptionSlot): unknown
  footer?(scope: { total: number; formattedTotal: string }): unknown
}>()

const localVote = shallowRef(defaultValue)
const id = useId()
const voted = computed(() => modelValue === undefined ? localVote.value : modelValue)
const result = computed(() => showResults || voted.value !== null)
const root = useTemplateRef<HTMLFieldSetElement>('root')
const results = useTemplateRef<HTMLDivElement>('results')
const copy = computed(() => ({ ...DEFAULT_POLL_LABELS, ...labels }))
const calculated = computed(() => calculatePollResults(options, voted.value))
const total = computed(() => calculated.value.total)
const numberFormat = computed(() => new Intl.NumberFormat(locale))
const percentFormat = computed(() => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }))
const formattedTotal = computed(() => numberFormat.value.format(calculated.value.totalExact))
const rows = computed(() => calculated.value.rows.map(row => ({ ...row, percentage: percentFormat.value.format(row.percentage / 100) })))

function vote(event: MouseEvent, option: PollOption) {
  if (event.defaultPrevented || !canVoteInPoll({ disabled, pending, showResults }, voted.value, option)) return
  if (modelValue === undefined) localVote.value = option.id
  emit('update:modelValue', option.id)
  emit('vote', option.id, option)
}

// A keyed vote button can lose focus when Vue moves it, even if it survives.
const voteControl = ':scope > .palm-ui-poll__options > li > .palm-ui-poll__vote'
let previousVote: HTMLButtonElement | undefined
onBeforeUpdate(() => {
  previousVote = result.value ? undefined : results.value?.querySelector<HTMLButtonElement>(voteControl + ':focus') ?? undefined
})
onUpdated(() => {
  const button = previousVote, host = results.value
  previousVote = undefined
  if (!button || !host || result.value || !canRestoreFocus(host, button)) return
  if (button.matches(':enabled:focus')) return
  const target = host.contains(button) && button.matches(':enabled')
    ? button : host.querySelector<HTMLButtonElement>(voteControl + ':enabled')
  target?.focus({ preventScroll: true })
})

watch(result, async (revealed, _, onCleanup) => {
  const host = root.value
  if (!host) return
  const tree = host.getRootNode() as Document | ShadowRoot
  const focused = tree.activeElement
  if (!host.contains(focused)) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  await nextTick()
  if (cancelled || !host.isConnected) return
  const document = host.ownerDocument
  // Leave newer focus alone, including focus moved outside the shadow root.
  if (tree.activeElement !== focused && document.activeElement && document.activeElement !== document.body) return
  const target = revealed ? results.value : host.querySelector<HTMLButtonElement>('button:not(:disabled)')
  target?.focus({ preventScroll: true })
})
</script>

<template>
  <fieldset ref="root" class="palm-ui-poll" :data-size="size" :data-tone="tone" :data-animate="animate || undefined">
    <legend class="palm-ui-poll__question">{{ question }}</legend>

    <p v-if="!options.length" class="palm-ui-poll__message">{{ copy.empty }}</p>
    <div v-else ref="results" class="palm-ui-poll__results" :role="result ? 'group' : undefined"
      :aria-label="result ? copy.results : undefined" :tabindex="result ? -1 : undefined">
      <ul class="palm-ui-poll__options" role="list" :aria-busy="!result && pending || undefined">
        <li v-for="(row, index) in rows" :key="row.option.id" class="palm-ui-poll__row" :data-selected="row.selected || undefined">
          <span v-if="result" class="palm-ui-poll__bar" :style="{ '--palm-ui-poll-share': row.fraction }" aria-hidden="true" />
          <span :id="`${id}-${index}`" class="palm-ui-poll__label" :aria-hidden="!result || undefined">
            <slot name="option" :option="row.option" :result="result" :selected="row.selected">{{ row.option.label }}</slot>
          </span>
          <span v-if="result" class="palm-ui-poll__percent">{{ row.percentage }}</span>
          <span class="palm-ui-poll__mark">
            <template v-if="row.selected">
              <IconCheck :size="16" aria-hidden="true" />
              <span class="palm-ui-poll__sr-only">{{ copy.selected }}</span>
            </template>
            <span v-else-if="!result" class="palm-ui-poll__indicator" aria-hidden="true" />
          </span>
          <button v-if="!result" type="button" class="palm-ui-poll__vote" :aria-labelledby="`${id}-${index}`"
            :disabled="disabled || row.option.disabled" :aria-disabled="pending || undefined" @click="vote($event, row.option)" />
        </li>
      </ul>
      <div v-if="result" class="palm-ui-poll__footer">
        <slot name="footer" :total="total" :formatted-total="formattedTotal">
          <span>{{ copy.total }} <strong>{{ formattedTotal }}</strong></span>
        </slot>
      </div>
      <p v-else-if="pending" class="palm-ui-poll__message" role="status">{{ copy.pending }}</p>
    </div>
  </fieldset>
</template>
