import type { InputHTMLAttributes } from 'vue'
import type { Appearance, FieldSize } from './types.js'
import type { StepperAppearance, StepperOptions } from './steppers/types.js'

export type NumberInputWheel = boolean | 'focus' | 'hover'
type ClassValue = string | Readonly<Record<string, boolean | null | undefined>> | readonly ClassValue[] | false | null | undefined
// Expanding DOM AutoFill through defineProps exceeds the TS7 bridge's union limit.
type NativeAttributes = Pick<InputHTMLAttributes,
  'id' | 'name' | 'form' | 'placeholder' | 'tabindex' | 'dir' | 'lang' |
  'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'> & { autocomplete?: string }

export interface NumberInputProps extends /* @vue-ignore */ NativeAttributes, StepperOptions {
  form?: string | undefined
  min?: number | undefined
  max?: number | undefined
  wheel?: NumberInputWheel | undefined
  wheelLoop?: boolean | undefined
  controls?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  invalid?: boolean | undefined
  size?: FieldSize | undefined
  appearance?: Appearance | undefined
  stepperAppearance?: StepperAppearance | undefined
  inputmode?: InputHTMLAttributes['inputmode'] | undefined
  ui?: Partial<Record<'root' | 'input' | 'decrement' | 'increment', ClassValue>> | undefined
}
