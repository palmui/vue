<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { IconCurrentLocation, IconTimezone } from '@tabler/icons-vue'
import Select from './Select.vue'
import type { ModelValue, SyncSearchFn } from './types.js'
import type { TimeZoneSelectProps } from './location-select/types.js'
import { availableTimeZones, canonicalTimeZone, timeZoneEntry, timeZoneEntries, timeZoneFilter, timeZoneGroups, timeZoneRow, type TimeZoneRow } from '@palmui/select'

const model = defineModel<string | null>()
const {
  locale = 'ru', label, placeholder, id, name, form, required, disabled, error, size, appearance,
  timeZones, suggestedZones, date, prefix = 'icon', searchable = true, clearable = true, groupBy = 'region', showOffset = true, showTime = false, detect = true,
} = defineProps<TimeZoneSelectProps>()

const isOpen = shallowRef(false)
const loaded = shallowRef(false)
const now = shallowRef(Date.now())
const dateStamp = computed(() => date && Number.isFinite(date.getTime()) ? date.getTime() : undefined)
const timestamp = computed(() => dateStamp.value ?? now.value)
const labels = computed(() => locale.split('-')[0]?.toLowerCase() === 'ru'
  ? { placeholder: 'Выберите часовой пояс', search: 'Найти часовой пояс', list: 'Часовые пояса', clear: 'Очистить часовой пояс', empty: 'Список часовых поясов пуст', noResults: 'Часовые пояса не найдены', detected: 'Мой часовой пояс', local: 'На этом устройстве', suggested: 'Рекомендуемые' }
  : { placeholder: 'Select time zone', search: 'Search time zones', list: 'Time zones', clear: 'Clear time zone', empty: 'No time zones available', noResults: 'No time zones found', detected: 'My time zone', local: 'On this device', suggested: 'Suggested' })

const selectedEntry = computed(() => model.value ? timeZoneEntry(model.value, locale, showTime) : undefined)
const selectedOptions = computed(() => selectedEntry.value ? [timeZoneRow(selectedEntry.value, timestamp.value, showOffset || prefix === 'offset')] : [])

const entries = computed(() => loaded.value ? timeZoneEntries(timeZones ?? availableTimeZones(), locale, showTime) : [])
const localId = shallowRef('')
const localEntry = computed(() => localId.value && detect ? timeZoneEntry(localId.value, locale, showTime) : undefined)
const suggestedIds = computed(() => new Set((loaded.value ? suggestedZones ?? [] : []).flatMap(id => {
  const canonical = canonicalTimeZone(id)
  return canonical ? [canonical] : []
})))
const rows = computed(() => {
  const mapRow = (entry: NonNullable<ReturnType<typeof timeZoneEntry>>) => timeZoneRow(
    selectedEntry.value?.canonical === entry.canonical ? selectedEntry.value : entry, timestamp.value, showOffset || prefix === 'offset',
  )
  const suggested: TimeZoneRow[] = []
  const rest: TimeZoneRow[] = []
  for (const entry of entries.value) {
    const list = suggestedIds.value.has(entry.canonical) ? suggested : rest
    list.push(mapRow(entry))
  }
  return { suggested, rest }
})
const device = computed(() => {
  const entry = localEntry.value
  if (!entry) return []
  const preferred = entries.value.find(zone => zone.canonical === entry.canonical)
  if (!preferred && timeZones !== undefined) return []
  const row = timeZoneRow(preferred ?? entry, timestamp.value, showOffset)
  return [{ ...row, value: '__device_time_zone__', local: true, label: labels.value.detected }]
})
const options = computed(() => [...device.value, ...rows.value.suggested, ...rows.value.rest])
const groups = computed(() => {
  if (groupBy === 'none') return undefined
  return [
    ...(device.value.length ? [{ label: labels.value.local, options: device.value }] : []),
    ...(rows.value.suggested.length ? [{ label: labels.value.suggested, options: rows.value.suggested }] : []),
    ...timeZoneGroups(rows.value.rest, groupBy, locale),
  ]
})

const search: SyncSearchFn<TimeZoneRow> = (query, items) => {
  const matches = timeZoneFilter(query)
  return items.filter(({ raw }) => matches(raw))
}
function update(value: ModelValue): void {
  if (value === null) {
    model.value = null
  } else if (value === '__device_time_zone__') {
    const row = device.value[0]
    if (row) model.value = row.zone
  } else if (typeof value === 'string') {
    model.value = value
  }
}

function open(): void {
  loaded.value = true
  localId.value = detect ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''
  now.value = Date.now()
  isOpen.value = true
}

watch([isOpen, dateStamp, () => showTime], ([open, fixedDate, displayTime], _, onCleanup) => {
  if (!open || fixedDate !== undefined) return
  now.value = Date.now()
  if (!displayTime) return
  let timer: ReturnType<typeof setTimeout>
  function tick(): void {
    now.value = Date.now()
    timer = setTimeout(tick, 60_000 - now.value % 60_000)
  }
  tick()
  onCleanup(() => clearTimeout(timer))
})
</script>

<template>
  <Select :model-value="model" :options="groupBy === 'none' ? options : undefined" :groups="groups"
    :selected-options="selectedOptions" :searchable="searchable" :search="search" :virtual="groupBy === 'none' && !showTime" :virtual-item-height="56"
    :id="id" :name="name" :form="form" :label="label" :placeholder="placeholder || labels.placeholder"
    :required="required" :disabled="disabled" :error="error" :size="size" :appearance="appearance"
    :clearable="clearable" :toggle-select="false" :search-placeholder="labels.search" :list-aria-label="labels.list"
    :clear-aria-label="labels.clear" :no-options-text="labels.empty" :no-results-text="labels.noResults"
    @update:model-value="update" @open="open" @close="isOpen = false">
    <template #prefix-icon v-if="prefix !== 'none'">
      <bdi v-if="prefix === 'offset' && selectedOptions[0]" class="palm-ui-location-select__meta" aria-hidden="true">{{ selectedOptions[0].offset }}</bdi>
      <IconTimezone v-else :size="18" aria-hidden="true" />
    </template>
    <template #group-label="{ group }">
      <span class="palm-ui-location-select__group-label">{{ group.label }}</span>
    </template>
    <template #selection="{ option, displayText, hasSelection }">
      <span v-if="option" class="palm-ui-location-select__row">
        <span class="palm-ui-location-select__name" :title="option.raw.city">{{ option.raw.city }}</span>
        <bdi v-if="showOffset && prefix !== 'offset'" class="palm-ui-location-select__meta">{{ option.raw.offset }}</bdi>
      </span>
      <span v-else class="palm-ui-selectbox-text" :class="{ 'is-placeholder': !hasSelection }">{{ displayText }}</span>
    </template>
    <template #option="{ option: { raw } }">
      <span class="palm-ui-location-select__row palm-ui-location-select__zone">
        <IconCurrentLocation v-if="raw.local" :size="18" aria-hidden="true" />
        <span class="palm-ui-location-select__details">
          <span class="palm-ui-location-select__name">{{ raw.local ? raw.label : raw.city }}</span>
          <bdi class="palm-ui-location-select__name palm-ui-location-select__meta" :title="raw.zone">{{ raw.local ? raw.city : raw.zone }}</bdi>
        </span>
        <span v-if="showOffset || raw.time" class="palm-ui-location-select__details palm-ui-location-select__details--end">
          <bdi v-if="showOffset" class="palm-ui-location-select__meta">{{ raw.offset }}</bdi>
          <bdi v-if="raw.time" class="palm-ui-location-select__meta">{{ raw.time }}</bdi>
        </span>
      </span>
    </template>
  </Select>
</template>
