<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue'
import { normalizeConsentSelection, parseConsentSelection, serializeConsentSelection } from '@palmui/feedback'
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
  labels?: Partial<{
    title: string
    description: string
    settings: string
    accept: string
    save: string
    policy: string
    close: string
    /** @deprecated Label for the former required-only action. */
    reject: string
  }>
}>()
const emit = defineEmits<{ decide: [value: ConsentSelection] }>()
const ready = shallowRef(!storageKey)
const draft = shallowRef<ReadonlySet<string>>(new Set())
const title = computed(() => labels?.title ?? 'Использование cookie')
const description = computed(() => labels?.description ?? 'Выберите, какие дополнительные cookie можно использовать.')
watch(settings, open => { if (open) draft.value = new Set(selection.value ?? []) }, { immediate: true })

onMounted(() => {
  let initial = true
  watch([() => storageKey, () => version], ([key, policyVersion]) => {
    if (key && (!initial || selection.value === null)) {
      try {
        selection.value = parseConsentSelection(window.localStorage.getItem(key), policyVersion, categories)
      } catch { /* Consent remains usable when storage is unavailable. */ }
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

function save(choice: 'all' | 'custom'): void {
  const result = normalizeConsentSelection(categories, choice === 'all' ? categories.map(category => category.id) : draft.value)
  selection.value = result
  if (storageKey) {
    try { window.localStorage.setItem(storageKey, serializeConsentSelection(version, result)) } catch { /* Optional persistence. */ }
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
          <a v-if="policyHref" :href="policyHref">{{ labels?.policy ?? 'Политика cookie' }}</a>
        </p>
      </div>
    </div>
    <div class="palm-ui-feedback-actions">
      <Button variant="ghost" size="sm" @click="settings = true">{{ labels?.settings ?? 'Настроить' }}</Button>
      <Button size="sm" @click="save('all')">{{ labels?.accept ?? 'Принять все' }}</Button>
    </div>
  </section>
  <Dialog v-model="settings" class="palm-ui-cookie-consent__settings" :title="title" :description="description" :close-label="labels?.close ?? 'Закрыть'">
    <ul class="palm-ui-cookie-consent__categories">
      <li v-for="category in categories" :key="category.id">
        <Switch class="palm-ui-cookie-consent__category-switch" :label="category.label" :disabled="category.required" :model-value="category.required || draft.has(category.id)"
          @update:model-value="toggle(category.id, $event)" />
        <p v-if="category.description">{{ category.description }}</p>
      </li>
    </ul>
    <template #footer>
      <Button size="sm" @click="save('custom')">{{ labels?.save ?? 'Сохранить выбор' }}</Button>
    </template>
  </Dialog>
</template>
