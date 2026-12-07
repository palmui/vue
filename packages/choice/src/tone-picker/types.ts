import type { Tone } from '@palmui/vue-primitives'

export type TonePickerValue = Tone | null
export interface TonePickerOption {
  value: TonePickerValue
  label: string
  disabled?: boolean | undefined
}
export interface TonePickerProps {
  label?: string | undefined
  options?: readonly TonePickerOption[]
  disabled?: boolean | undefined
  readonly?: boolean | undefined
}
export const DEFAULT_TONE_OPTIONS: readonly TonePickerOption[] = [
  { value: null, label: 'По умолчанию' },
  { value: 'white', label: 'White' },
  { value: 'blue', label: 'Blue' },
  { value: 'accent', label: 'Accent' },
  { value: 'green', label: 'Green' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'red', label: 'Red' },
]
