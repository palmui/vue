import type { Appearance, FieldSize } from '../types.js'
import type { StepperOptions } from '../steppers/types.js'
export type CurrencyPosition = 'auto' | 'start' | 'end'
export type CurrencyDisplay = 'symbol' | 'narrowSymbol' | 'code'
type ClassValue = string | Readonly<Record<string, boolean | null | undefined>> | readonly ClassValue[] | false | null | undefined
export interface CurrencyFormatOptions {
  currency?: string | undefined
  locale?: string | undefined
  currencyDisplay?: CurrencyDisplay | undefined
  precision?: number | undefined
  useGrouping?: boolean | undefined
}
export interface CurrencyInputProps extends CurrencyFormatOptions, StepperOptions {
  /** Prefix for the accessible description that identifies the currency code. */
  currencyLabel?: string | undefined
  id?: string | undefined
  name?: string | undefined
  form?: string | undefined
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  placeholder?: string | undefined
  currencyPosition?: CurrencyPosition | undefined
  allowNegative?: boolean | undefined
  min?: number | undefined
  max?: number | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  invalid?: boolean | undefined
  size?: FieldSize | undefined
  appearance?: Appearance | undefined
  ui?: Partial<Record<'root' | 'control' | 'input' | 'currency' | 'decrement' | 'increment', ClassValue>> | undefined
}
