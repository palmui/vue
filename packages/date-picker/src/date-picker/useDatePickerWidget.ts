import { nextTick, onScopeDispose, watch, type ShallowRef } from 'vue'
import type { CalendarSelectionValue } from '@shelamkoff/date-picker'
import { pickerSelectionKey, definedPickerOptions, type DefinedPickerOptions } from '@palmui/date-picker'

interface Widget<Value, Options> {
  readonly value: Value
  setValue(value: Value): void
  update(options: DefinedPickerOptions<Options>): void
  focus(): void
  destroy(): void
}

export function useDatePickerWidget<Value extends CalendarSelectionValue | string, Options extends object, Reason>(
  host: Readonly<ShallowRef<HTMLElement | null>>,
  options: () => Options,
  value: () => Value,
  create: (host: HTMLElement, options: DefinedPickerOptions<Options> & { value: Value; onChange: (value: Value, reason: Reason) => void }) => Widget<Value, Options>,
  change: (value: Value, reason: Reason) => void,
  requiresRemount?: (next: Options, previous: Options) => boolean,
) {
  let widget: Widget<Value, Options> | undefined

  function syncValue() {
    const selected = value()
    if (widget && pickerSelectionKey(widget.value) !== pickerSelectionKey(selected)) widget.setValue(selected)
  }

  function dispose() {
    widget?.destroy()
    widget = undefined
  }

  watch(() => [host.value, options(), value()] as const, ([element, next, selected], previous) => {
    const [previousElement, previousOptions] = previous ?? []
    const removedOption = previousOptions && Object.keys(previousOptions).some(key => !Object.hasOwn(next, key) || ((previousOptions as Record<string, unknown>)[key] !== undefined && (next as Record<string, unknown>)[key] === undefined))
    if (element !== previousElement || removedOption || (previousOptions && requiresRemount?.(next, previousOptions))) dispose()
    if (!element) return
    if (widget) {
      if (next !== previousOptions) widget.update(definedPickerOptions(next))
      syncValue()
      return
    }
    widget = create(element, {
      ...definedPickerOptions(next),
      value: selected,
      onChange(selected, reason) {
        const owner = widget
        change(selected, reason)
        void nextTick(() => { if (widget === owner) syncValue() })
      },
    })
  }, { flush: 'post' })

  onScopeDispose(dispose)

  return {
    focus: () => widget?.focus(),
  }
}
