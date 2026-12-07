import type { FieldSize } from '@palmui/vue-forms'
import type { Tone } from '@palmui/vue-primitives'

export type SliderValue = number | readonly number[]
export type SliderOrientation = 'horizontal' | 'vertical'
export interface SliderMark { value: number; label?: string | undefined }

export interface SliderProps<Value extends SliderValue = SliderValue> {
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  invalid?: boolean | undefined
  required?: boolean | undefined
  min?: number | undefined
  max?: number | undefined
  step?: number | undefined
  minStepsBetweenThumbs?: number | undefined
  defaultValue?: Value | undefined
  variant?: 'elastic' | 'track' | undefined
  orientation?: SliderOrientation | undefined
  inverted?: boolean | undefined
  size?: FieldSize | undefined
  tone?: Tone | 'neutral' | undefined
  color?: string | undefined
  marks?: boolean | readonly (number | SliderMark)[] | undefined
  showMarkLabels?: boolean | undefined
  showValue?: 'auto' | 'always' | 'never' | undefined
  showValueLabel?: boolean | undefined
  formatValue?: ((value: number) => string) | undefined
  formatValueLabel?: ((values: readonly number[]) => string) | undefined
  locale?: string | undefined
  formatOptions?: Intl.NumberFormatOptions | undefined
  thumbLabels?: readonly string[] | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  name?: string | undefined
  form?: string | undefined
}
