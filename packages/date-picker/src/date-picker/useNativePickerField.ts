import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import { pickerSelectionKey, type EditablePickerBinding, type NativePickerChangeReason, type NativePickerValueOptions } from '@palmui/date-picker'
import type { CalendarSelectionValue } from '@shelamkoff/date-picker'

// Picker configuration consists of primitive options, Date bounds, callbacks
// and static range presets. Capture a reactive snapshot without comparing
// callbacks by source text or recreating a field for equivalent props.
// Keep explicitly undefined keys: native update() merges the top-level patch,
// so removing a prop must overwrite its previous value, not omit the key.
function snapshotConfiguration<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (Object.prototype.toString.call(value) === '[object Date]')
    return new Date(Date.prototype.getTime.call(value)) as T
  if (Array.isArray(value)) return value.map(snapshotConfiguration) as T
  return Object.fromEntries(Object.entries(value)
    .map(([key, entry]) => [key, snapshotConfiguration(entry)])) as T
}

function sameConfiguration(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (a instanceof Date || b instanceof Date)
    return a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime())
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => sameConfiguration(value, b[i]))
  const left = Object.entries(a), right = b as Record<string, unknown>
  return left.length === Object.keys(right).length && left.every(([key, value]) => Object.hasOwn(right, key) && sameConfiguration(value, right[key]))
}

/** Native fields own editing, validity, form submission and DOM lifecycle. */
export function useNativePickerField<Value extends CalendarSelectionValue | string, Options extends NativePickerValueOptions<Value>>(
  source: () => Omit<Options, 'value' | 'onChange'>,
  selected: () => Value | undefined,
  mount: (host: HTMLElement, options: Options) => EditablePickerBinding<Options, Value>,
  change: (value: Value, reason: NativePickerChangeReason) => void,
) {
  const host = shallowRef<HTMLElement | null>(null)
  const ready = shallowRef(false)
  const settings = computed((previous?: Omit<Options, 'value' | 'onChange'>) => {
    const next = snapshotConfiguration(source())
    return previous && sameConfiguration(previous, next) ? previous : next
  })
  let binding: EditablePickerBinding<Options, Value> | undefined
  let alive = true
  let revision = 0

  function reconcile(configurationChanged = false) {
    if (!alive || !binding) return
    const value = selected()
    if (configurationChanged || pickerSelectionKey(binding.value) !== pickerSelectionKey(value))
      binding.update({ ...settings.value, value } as Partial<Options>)
  }
  function publish(value: Value, reason: NativePickerChangeReason) {
    if (!alive) return
    const token = ++revision
    change(value, reason)
    // A controlled parent can reject a proposed value.
    void nextTick(() => { if (alive && token === revision) reconcile() })
  }

  onMounted(() => {
    if (!host.value || !alive) return
    binding = mount(host.value, { ...settings.value, value: selected(), onChange: publish } as Options)
    ready.value = true
  })
  // Deliver simultaneous options/model changes in one native transaction.
  watch([settings, () => pickerSelectionKey(selected())], ([next], [previous]) => {
    reconcile(next !== previous)
  }, { flush: 'post' })
  onScopeDispose(() => { alive = false; revision++; const current = binding; binding = undefined; current?.destroy() })
  return { host, ready, open: () => binding?.show(), close: () => binding?.close(), focus: () => binding?.focus() }
}
