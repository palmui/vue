import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import { pickerSelectionKey, type EditablePickerBinding, type NativePickerChangeReason, type NativePickerValueOptions } from '@palmui/date-picker'
import type { CalendarSelectionValue } from '@shelamkoff/date-picker'

/** Native fields own editing, validity, form submission and DOM lifecycle. */
export function useNativePickerField<Value extends CalendarSelectionValue | string, Options extends NativePickerValueOptions<Value>>(
  source: () => Omit<Options, 'value' | 'onChange'>,
  selected: () => Value | undefined,
  mount: (host: HTMLElement, options: Options) => EditablePickerBinding<Options, Value>,
  change: (value: Value, reason: NativePickerChangeReason) => void,
) {
  const host = shallowRef<HTMLElement | null>(null)
  const ready = shallowRef(false)
  const settings = computed(source)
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
  watch(settings, () => reconcile(true), { deep: true, flush: 'post' })
  watch(() => pickerSelectionKey(selected()), () => reconcile(), { flush: 'post' })
  onScopeDispose(() => { alive = false; revision++; const current = binding; binding = undefined; current?.destroy() })
  return { host, ready, open: () => binding?.show(), close: () => binding?.close(), focus: () => binding?.focus() }
}
