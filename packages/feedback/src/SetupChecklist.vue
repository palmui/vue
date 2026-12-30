<script setup lang="ts">
import { computed, nextTick, onBeforeUpdate, onUpdated, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { resolveFeedbackHref, checklistProgress, toggleChecklistItem, checklistLabels } from '@palmui/feedback'
import { IconCheck, IconChevronDown, IconX } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { Progress } from '@palmui/vue-primitives'
import type { SetupChecklistItem } from './feedback.types.js'

const completed = defineModel<readonly string[]>({ default: () => [] })
const dismissed = defineModel<boolean>('dismissed', { default: false })
const { items, title = 'Начало работы', description, formatProgress, variant = 'card', position = 'fixed', collapsible = true, dismissible = true, labels } = defineProps<{
  items: readonly SetupChecklistItem[]
  title?: string
  description?: string
  formatProgress?: (done: number, total: number) => string
  variant?: 'card' | 'inline' | 'floating'
  position?: 'fixed' | 'inline'
  collapsible?: boolean
  dismissible?: boolean
  labels?: Partial<{ close: string; progress: string; optional: string; expand: string; collapse: string }>
}>()
const copy = computed(() => ({ ...checklistLabels, ...labels }))
const actionHref = (href?: string) => resolveFeedbackHref(href, typeof document === 'undefined' ? undefined : document.baseURI)
const emit = defineEmits<{ action: [item: SetupChecklistItem]; secondaryAction: [item: SetupChecklistItem]; complete: [] }>()
const collapsed = shallowRef(false)
const expanded = shallowRef(false)
const requestedTask = shallowRef<string | null>()
const listId = useId()
const list = useTemplateRef<HTMLUListElement>('list')
const launcher = useTemplateRef<InstanceType<typeof Button>>('launcher')
const panel = useTemplateRef<HTMLElement>('panel')
const checklist = computed(() => checklistProgress(items, completed.value))
const completeIds = computed(() => checklist.value.completeIds)
const total = computed(() => checklist.value.total)
const count = computed(() => checklist.value.count)
const firstIncomplete = computed(() => checklist.value.firstIncomplete)
const activeTask = computed(() => requestedTask.value === undefined ? firstIncomplete.value : requestedTask.value)
const hasDetails = (item: SetupChecklistItem) => Boolean(item.description || item.action || item.secondaryAction)
const requestedHasDetails = computed(() => {
  const task = requestedTask.value
  return task != null && items.some(item => item.id === task && hasDetails(item))
})

function toggleTask(id: string) {
  requestedTask.value = activeTask.value === id ? null : id
}

function closeFloating(event: KeyboardEvent) {
  if (variant !== 'floating' || !expanded.value || event.defaultPrevented || event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  expanded.value = false
}

function moveTaskFocus(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return
  if (event.altKey || event.ctrlKey || event.metaKey || !(event.target instanceof HTMLButtonElement)) return
  if (!event.target.matches('.palm-ui-setup-checklist__trigger')) return
  const buttons = Array.from(list.value?.querySelectorAll<HTMLButtonElement>('.palm-ui-setup-checklist__trigger') ?? [])
  const index = buttons.indexOf(event.target)
  if (index < 0) return
  const moves: Record<string, number> = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: buttons.length - 1 }
  const next = Object.hasOwn(moves, event.key) ? moves[event.key] : undefined
  if (next === undefined) return
  event.preventDefault()
  buttons[(next + buttons.length) % buttons.length]?.focus()
}

function update(item: SetupChecklistItem, event: Event): void {
  const input = event.target as HTMLInputElement
  const previous = count.value
  completed.value = toggleChecklistItem(completed.value, item.id, input.checked)
  void nextTick(() => {
    input.checked = completeIds.value.has(item.id)
    if (previous < total.value && count.value === total.value) emit('complete')
  })
}

watch([completeIds, requestedHasDetails], ([ids, expandable], [previous]) => {
  const task = requestedTask.value
  if (task != null && (!expandable || (ids.has(task) && !previous.has(task)))) requestedTask.value = undefined
})

let previousFocus: { control: Element; row: Element } | undefined
onBeforeUpdate(() => {
  const tree = list.value?.getRootNode() as Document | ShadowRoot | undefined
  const control = tree?.activeElement
  const row = control?.closest('[data-task-id]')
  previousFocus = control && row && list.value?.contains(row) ? { control, row } : undefined
})

onUpdated(() => {
  const previous = previousFocus
  previousFocus = undefined
  const host = list.value
  if (!previous || !host?.isConnected) return
  const { control, row } = previous
  if (control.isConnected && !control.matches(':disabled') && !control.closest('[inert]')) return
  const tree = host.getRootNode() as Document | ShadowRoot
  const document = host.ownerDocument
  // A disabled input may still be active. Leave any newer focus alone.
  if (tree.activeElement !== control && document.activeElement && document.activeElement !== document.body) return
  const survivingRow = host.contains(row) ? row : null
  const target = survivingRow?.querySelector<HTMLButtonElement>('.palm-ui-setup-checklist__trigger') ??
    survivingRow?.querySelector<HTMLInputElement>('input:enabled') ?? panel.value
  target?.focus({ preventScroll: true })
})

watch(expanded, (open) => {
  if (open) panel.value?.focus({ preventScroll: true })
  else launcher.value?.focus({ preventScroll: true })
}, { flush: 'post' })
</script>

<template>
  <div v-if="!dismissed" class="palm-ui-setup-checklist" :data-variant="variant" :data-position="position">
    <Button v-if="variant === 'floating' && !expanded" ref="launcher" variant="secondary" :aria-expanded="false" @click="expanded = true">{{ title }}</Button>
    <section v-else ref="panel" class="palm-ui-setup-checklist__panel" :aria-label="title" tabindex="-1"
      @keydown.esc="closeFloating">
      <header class="palm-ui-feedback-heading">
        <div>
          <h2>{{ title }}</h2>
          <p v-if="description" class="palm-ui-setup-checklist__description">{{ description }}</p>
        </div>
        <div class="palm-ui-feedback-actions">
          <button v-if="collapsible" type="button" class="palm-ui-dialog__close" :aria-controls="listId" :aria-expanded="!collapsed"
            :aria-label="collapsed ? copy.expand : copy.collapse" @click="collapsed = !collapsed">
            <IconChevronDown :size="16" class="palm-ui-setup-checklist__chevron" aria-hidden="true" />
          </button>
          <button v-if="dismissible || variant === 'floating'" type="button" class="palm-ui-dialog__close"
            :aria-label="copy.close" @click="variant === 'floating' ? expanded = false : dismissed = true">
            <IconX :size="17" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div v-if="total" class="palm-ui-setup-checklist__progress">
        <Progress :value="count" :max="total" :label="copy.progress" size="sm" tone="current" />
        <small>{{ formatProgress?.(count, total) ?? `${count} / ${total}` }}</small>
      </div>
      <ul v-show="!collapsed || !collapsible" :id="listId" ref="list" class="palm-ui-setup-checklist__list" @keydown="moveTaskFocus">
        <li v-for="(item, index) in items" :key="item.id" :data-task-id="item.id"
          :data-active="activeTask === item.id || undefined" :data-completed="completeIds.has(item.id) || undefined">
          <div class="palm-ui-setup-checklist__row">
            <label class="palm-ui-setup-checklist__check">
              <input type="checkbox" :aria-label="item.title" :checked="completeIds.has(item.id)" :disabled="item.done" @change="update(item, $event)" />
              <span aria-hidden="true"><IconCheck :size="14" /></span>
            </label>
            <button v-if="hasDetails(item)" type="button" class="palm-ui-setup-checklist__trigger"
              :aria-controls="`${listId}-task-${index}`" :aria-expanded="activeTask === item.id" @click="toggleTask(item.id)">
              <component :is="item.icon" v-if="item.icon" :size="16" aria-hidden="true" />
              <span class="palm-ui-setup-checklist__title">{{ item.title }}</span>
              <small v-if="item.optional" class="palm-ui-setup-checklist__optional">{{ copy.optional }}</small>
              <IconChevronDown :size="15" class="palm-ui-setup-checklist__chevron" aria-hidden="true" />
            </button>
            <div v-else class="palm-ui-setup-checklist__static">
              <component :is="item.icon" v-if="item.icon" :size="16" aria-hidden="true" />
              <span class="palm-ui-setup-checklist__title">{{ item.title }}</span>
              <small v-if="item.optional" class="palm-ui-setup-checklist__optional">{{ copy.optional }}</small>
            </div>
          </div>
          <div v-if="hasDetails(item)" :id="`${listId}-task-${index}`"
            class="palm-ui-setup-checklist__details" :inert="activeTask !== item.id" :aria-hidden="activeTask !== item.id || undefined">
            <div class="palm-ui-setup-checklist__clip">
              <div class="palm-ui-setup-checklist__body">
                <p v-if="item.description" class="palm-ui-setup-checklist__description">{{ item.description }}</p>
                <div v-if="item.action || item.secondaryAction" class="palm-ui-setup-checklist__actions">
                  <a v-if="item.action && actionHref(item.action.href)" class="palm-ui-button palm-ui-button--primary palm-ui-button--sm" :href="actionHref(item.action.href)" @click="emit('action', item)">{{ item.action.label }}</a>
                  <Button v-else-if="item.action" size="sm" @click="emit('action', item)">{{ item.action.label }}</Button>
                  <a v-if="item.secondaryAction && actionHref(item.secondaryAction.href)" class="palm-ui-button palm-ui-button--ghost palm-ui-button--sm" :href="actionHref(item.secondaryAction.href)" @click="emit('secondaryAction', item)">{{ item.secondaryAction.label }}</a>
                  <Button v-else-if="item.secondaryAction" size="sm" variant="ghost" @click="emit('secondaryAction', item)">{{ item.secondaryAction.label }}</Button>
                </div>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
