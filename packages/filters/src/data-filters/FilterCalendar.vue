<script setup lang="ts">
import { nextTick, onScopeDispose, useTemplateRef, watch } from 'vue'
import { mountFilterCalendar, type FilterCalendarBinding, type FilterCalendarMode, type FilterCalendarSelection } from '@palmui/filters/calendar'
import type { FieldSize } from '@palmui/vue-forms'

const props = defineProps<{
  mode: FilterCalendarMode
  value: FilterCalendarSelection
  locale: string
  size: FieldSize
  disabled: boolean
}>()
const emit = defineEmits<{ change: [value: FilterCalendarSelection] }>()
const host = useTemplateRef<HTMLElement>('host')
let binding: FilterCalendarBinding | undefined
let owner: HTMLElement | null = null
function release() {
  const current = binding
  binding = undefined
  owner = null
  current?.destroy()
}
watch(() => [host.value, props.mode, props.value, props.locale, props.size, props.disabled] as const,
  ([element, mode, value, locale, size, disabled]) => {
    if (element !== owner) release()
    if (!element) return
    const options = { mode, value, locale, size, disabled }
    if (binding) { binding.update(options); return }
    const mounted = mountFilterCalendar(element, { ...options, onChange(next) {
      emit('change', next)
      // A controlled value can be rejected. Reconcile only the same active widget.
      void nextTick(() => { if (binding === mounted) mounted.setValue(props.value) })
    } })
    binding = mounted
    owner = element
  }, { flush: 'post', immediate: true })
onScopeDispose(release)
defineExpose({ focus: () => binding?.focus() })
</script>

<template>
  <div ref="host" class="palm-ui-filter-calendar-host" />
</template>
