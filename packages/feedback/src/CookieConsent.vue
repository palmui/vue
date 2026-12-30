<script setup lang="ts">
import { computed, nextTick, onBeforeUpdate, onMounted, onScopeDispose, onUpdated, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import { resolveFeedbackHref, normalizeConsentSelection, parseConsentSelection, serializeConsentSelection, consentLabels, sameConsentCategories, sameConsentSelection, type ConsentLabels } from '@palmui/feedback'
import { IconCookie } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { Dialog } from '@palmui/vue-modal'
import { Switch } from '@palmui/vue-primitives'
import type { ConsentCategory, ConsentSelection } from './feedback.types.js'

const selection = defineModel<ConsentSelection | null>({ default: null })
const settings = defineModel<boolean>('settings', { default: false })
const { categories, variant = 'bar', position = 'fixed', policyHref, storageKey, version = 1, labels } = defineProps<{
  categories: readonly ConsentCategory[]
  variant?: 'bar' | 'card'
  position?: 'fixed' | 'inline'
  policyHref?: string
  storageKey?: string
  version?: number | string
  labels?: Partial<ConsentLabels>

}>()
const emit = defineEmits<{ decide: [value: ConsentSelection] }>()
const ready = shallowRef(!storageKey)
const draft = shallowRef<ReadonlySet<string>>(new Set())
const copy = computed(() => ({ ...consentLabels, ...labels }))
const title = computed(() => copy.value.title)
const description = computed(() => copy.value.description)
const policyLink = computed(() => resolveFeedbackHref(policyHref, typeof document === 'undefined' ? undefined : document.baseURI))
const settingsId = `palm-ui-cookie-consent-${useId()}`
const categoryList = useTemplateRef<HTMLUListElement>('categoryList')
const saveChoice = useTemplateRef<InstanceType<typeof Button>>('saveChoice')
let focusedSwitch: Element | undefined
onBeforeUpdate(() => {
  const list = categoryList.value
  const active = list && activeElementInTree(list)
  focusedSwitch = active && list?.contains(active) && active.matches('input:enabled') ? active : undefined
})
onUpdated(() => {
  const previous = focusedSwitch
  focusedSwitch = undefined
  const list = categoryList.value
  if (settings.value && previous && list?.contains(previous) && previous.matches(':disabled') && canRestoreFocus(list, previous)) {
    saveChoice.value?.focus({ preventScroll: true })
  }
})
let revision = 0
let disposed = false
onScopeDispose(() => { disposed = true; revision++ })
watch(settings, open => { if (open) draft.value = new Set(selection.value ?? []) }, { immediate: true })

onMounted(() => {
  let initial = true
  watch([() => storageKey, () => version], ([key, policyVersion]) => {
    if (key && (!initial || selection.value === null)) {
      try {
        selection.value = parseConsentSelection(window.localStorage.getItem(key), policyVersion, categories)
      } catch { selection.value = null /* Consent remains usable when storage is unavailable. */ }
    }
    if (settings.value) draft.value = new Set(selection.value ?? [])
    ready.value = true
    initial = false
  }, { immediate: true })
})

function toggle(id: string, enabled: boolean): void {
  const updated = new Set(draft.value)
  if (enabled) updated.add(id)
  else updated.delete(id)
  draft.value = updated
}

async function save(choice: 'all' | 'custom'): Promise<void> {
  const request = ++revision
  const policyCategories = categories, policyVersion = version, key = storageKey
  const result = normalizeConsentSelection(policyCategories, choice === 'all' ? policyCategories.map(category => category.id) : draft.value)
  selection.value = result
  // A controlled parent can reject a proposed choice. Wait for prop reconciliation.
  await nextTick()
  if (disposed || request !== revision || key !== storageKey || policyVersion !== version ||
    !sameConsentCategories(categories, policyCategories) || !sameConsentSelection(selection.value, result)) return
  if (key) {
    try { window.localStorage.setItem(key, serializeConsentSelection(policyVersion, result)) } catch { /* Optional persistence. */ }
  }
  settings.value = false
  emit('decide', result)
}
</script>

<template>
  <section v-if="ready && selection === null" class="palm-ui-cookie-consent" :data-variant="variant" :data-position="position" :aria-label="title">
    <div class="palm-ui-cookie-consent__copy">
      <IconCookie :size="22" aria-hidden="true" />
      <div>
        <h2>{{ title }}</h2>
        <p>{{ description }}
          <a v-if="policyLink" :href="policyLink">{{ copy.policy }}</a>
        </p>
      </div>
    </div>
    <div class="palm-ui-feedback-actions">
      <Button variant="ghost" size="sm" aria-haspopup="dialog" :aria-expanded="settings" :aria-controls="settingsId" @click="settings = true">{{ copy.settings }}</Button>
      <Button size="sm" @click="save('all')">{{ copy.accept }}</Button>
    </div>
  </section>
  <Dialog :id="settingsId" v-model="settings" class="palm-ui-cookie-consent__settings" :title="title" :description="description" :close-label="copy.close">
    <ul ref="categoryList" class="palm-ui-cookie-consent__categories">
      <li v-for="(category, index) in categories" :key="category.id">
        <Switch class="palm-ui-cookie-consent__category-switch" :label="category.label" :disabled="category.required" :model-value="category.required || draft.has(category.id)"
          :aria-describedby="category.description ? `${settingsId}-description-${index}` : undefined" @update:model-value="toggle(category.id, $event)" />
        <p v-if="category.description" :id="`${settingsId}-description-${index}`">{{ category.description }}</p>
      </li>
    </ul>
    <template #footer>
      <Button ref="saveChoice" size="sm" @click="save('custom')">{{ copy.save }}</Button>
    </template>
  </Dialog>
</template>
